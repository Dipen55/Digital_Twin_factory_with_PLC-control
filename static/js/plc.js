(() => {
  "use strict";

  const PROJECT_KEY = "smart_factory_plc_project_v2";
  const THEME_KEY = "smart_factory_plc_theme";
  const PROJECT_FORMAT = "smart-factory-plc-project";
  const PROJECT_VERSION = 2;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const state = {
    machines: [],
    zones: [],
    alarms: [],
    project: createProject(),
    activeView: "ladder",
    runtimeVisualSignature: "",
    selectedNetworkId: null,
    selectedInstructionId: null,
    runtimeSnapshot: { mode: "STOPPED", compiled: false, inputs: {}, outputs: {}, tag_values: {}, forced_inputs: {}, counters: {}, timers: {} },
    zoom: 115,
    lastCompiled: false,
    dirty: false,
    refreshTimer: null,
    runtimeTimer: null,
    startPending: false,
    stopCommandPending: false,
    stopPending: false,
    runtimePollInFlight: false,
    inputForcePending: new Set(),
    undoStack: [],
    redoStack: []
  };

  function createProject(name = "Smart Factory Automation") {
    return {
      format: PROJECT_FORMAT,
      version: PROJECT_VERSION,
      metadata: { name, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      configuration: { cpu: { kind: "software", vendorHardware: false }, scanPeriodMs: null },
      tags: [],
      blocks: [{ id: "OB1_Main", name: "OB1_Main", type: "OB", language: "LAD", networks: [] }]
    };
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[ch]);
  }

  function applyTheme(theme) {
    const activeTheme = theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = activeTheme;
    const button = $("#themeToggle");
    button.textContent = activeTheme === "dark" ? "☀ Bright" : "◐ Dark";
    button.title = activeTheme === "dark" ? "Switch to bright mode" : "Switch to dark mode";
    button.setAttribute("aria-pressed", String(activeTheme === "light"));
  }

  function showToast(message, type = "info") {
    const region = $("#toastRegion");
    const toast = document.createElement("div");
    toast.className = `toast${type === "error" ? " error" : ""}`;
    toast.textContent = message;
    region.appendChild(toast);
    window.setTimeout(() => toast.remove(), 3600);
  }

  function showAppDialog({ title, message, value = "", inputLabel = "Name", placeholder = "", confirmText = "Confirm", needsInput = true }) {
    const dialog = $("#appDialog");
    const form = $("#appDialogForm");
    const input = $("#appDialogInput");
    $("#appDialogTitle").textContent = title;
    $("#appDialogMessage").textContent = message;
    $("#appDialogInputLabel").textContent = inputLabel;
    $("#appDialogConfirm").textContent = confirmText;
    $("#appDialogInputWrap").hidden = !needsInput;
    input.value = value;
    input.placeholder = placeholder;
    input.required = needsInput;
    return new Promise(resolve => {
      const onSubmit = event => {
        event.preventDefault();
        dialog.close(event.submitter && event.submitter.value === "cancel" ? "cancel" : "confirm");
      };
      const onClose = () => {
        form.removeEventListener("submit", onSubmit);
        resolve(dialog.returnValue === "confirm" ? (needsInput ? input.value : true) : null);
      };
      form.addEventListener("submit", onSubmit);
      dialog.addEventListener("close", onClose, { once: true });
      dialog.showModal();
      if (needsInput) input.focus();
    });
  }

  function setMessage(message, type = "ready") {
    $("#bottomMessage").textContent = message;
    $("#bottomTime").textContent = new Date().toLocaleTimeString();
    $("#messageBadge").textContent = type === "error" ? "1" : "0";
    $(".bottom-ok").textContent = type === "error" ? "!" : "✓";
    $(".bottom-ok").style.color = type === "error" ? "var(--red)" : "var(--green)";
  }

  async function runtimeRequest(path, method = "GET", body) {
    const response = await fetch(path, {
      method,
      headers: body ? { "Content-Type": "application/json", Accept: "application/json" } : { Accept: "application/json" },
      body: body ? JSON.stringify(body) : undefined
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.detail || `PLC runtime returned HTTP ${response.status}.`);
    const visualSignature = JSON.stringify([
      result.mode,
      result.tag_values,
      result.forced_inputs,
      result.counters,
      result.timers,
      result.maintenance_zones
    ]);
    const runtimeVisualChanged = visualSignature !== state.runtimeVisualSignature;
    state.runtimeVisualSignature = visualSignature;
    const resultRevision = Number(result.state_revision);
    const currentRevision = Number(state.runtimeSnapshot.state_revision);
    if (!Number.isFinite(currentRevision) || !Number.isFinite(resultRevision) || resultRevision >= currentRevision) {
      state.runtimeSnapshot = result;
    }
    updateRuntimeControls();
    if (runtimeVisualChanged && state.activeView === "tags") renderTags();
    if (runtimeVisualChanged) renderLadderRuntime();
    return result;
  }

  function getTagDefinition(tagName) {
    return state.project.tags.find(tag => tag.name.toLowerCase() === String(tagName || "").toLowerCase());
  }

  function getMachineRecord(machineTag) {
    return state.machines.find(machine => machine.tag === machineTag);
  }

  function getMachineName(machineTag) {
    return getMachineRecord(machineTag)?.name;
  }

  function isForceableInput(tagName) {
    const tag = getTagDefinition(tagName);
    return Boolean(
      tag
      && tag.scope === "input"
      && tag.source !== "runtime"
    );
  }

  function isSwitchableContact(tagName) {
    return isForceableInput(tagName) || tagName === "System.AutoRequest";
  }

  async function toggleLadderInput(tagName) {
    if (
      state.runtimeSnapshot.mode !== "RUNNING"
      || !isSwitchableContact(tagName)
      || state.inputForcePending.has(tagName)
    ) return;
    state.inputForcePending.add(tagName);
    const tagDefinition = getTagDefinition(tagName);
    const forced = state.runtimeSnapshot.forced_inputs || {};
    const currentValue = Object.prototype.hasOwnProperty.call(forced, tagName)
      ? Boolean(forced[tagName])
      : Boolean(state.runtimeSnapshot.tag_values?.[tagName] ?? state.runtimeSnapshot.inputs?.[tagName]);
    const value = !currentValue;
    if (tagName === "System.AutoRequest") {
      const pushbutton = value ? "System.StartPB" : "System.StopPB";
      try {
        await runtimeRequest("/api/plc/runtime/inputs/force", "POST", { tag: pushbutton, value: true });
        await runtimeRequest(`/api/plc/runtime/inputs/force/${encodeURIComponent(pushbutton)}`, "DELETE");
        const latchIsSet = Boolean(state.runtimeSnapshot.tag_values?.[tagName]);
        if (latchIsSet === value) {
          setMessage(`System.AutoRequest ${value ? "started" : "stopped"} through ${pushbutton}.`);
        } else {
          setMessage(`System.AutoRequest did not change. Check E-stop, batch, CPU, and zone interlocks.`, "error");
        }
      } catch (error) {
        setMessage(`Could not switch System.AutoRequest: ${error.message}`, "error");
        showToast("Could not switch the master line latch.", "error");
      } finally {
        state.inputForcePending.delete(tagName);
        renderLadderRuntime();
      }
      return;
    }
    try {
      await runtimeRequest("/api/plc/runtime/inputs/force", "POST", { tag: tagName, value });
      setMessage(`${tagName} toggled ${value ? "TRUE" : "FALSE"} from the Ladder contact.`);
    } catch (error) {
      setMessage(`Could not toggle ${tagName}: ${error.message}`, "error");
      showToast(`Could not toggle ${tagName}.`, "error");
    } finally {
      state.inputForcePending.delete(tagName);
      renderLadderRuntime();
    }
  }

  function updateRuntimeControls() {
    const running = state.runtimeSnapshot.mode === "RUNNING";
    const twinReady = Boolean(state.runtimeSnapshot.twin_connected);
    const hasProgram = getMainBlock().networks.length > 0;
    $("#startPlcBtn").disabled = !hasProgram || running || state.startPending;
    $("#startPlcBtn").title = !hasProgram ? "Add a Ladder network before starting" : state.lastCompiled ? "Start the compiled virtual PLC" : "Compile the current program and start the virtual PLC";
    $("#stopPlcBtn").disabled = !running || state.stopCommandPending;
    $("#runtimeStateText").textContent = running ? "PLC RUNNING" : state.runtimeSnapshot.compiled ? "PLC STOPPED" : "PLC NOT COMPILED";
    $("#runtimeStateText").style.color = running ? "var(--green)" : state.runtimeSnapshot.compiled ? "var(--amber)" : "var(--red)";
    $("#runtimeModeValue").textContent = state.runtimeSnapshot.mode || "STOPPED";
    $("#footerCpuMode").textContent = running ? "RUN" : "STOP";
    $("#runtimeScanValue").textContent = String(state.runtimeSnapshot.scan_count || 0);
    $("#runtimeInputsValue").textContent = String(Object.keys(state.runtimeSnapshot.inputs || {}).length);
    $("#runtimeOutputsValue").textContent = String(Object.keys(state.runtimeSnapshot.outputs || {}).length);
    $("#runtimeTwinValue").textContent = twinReady ? "Connected" : "Standalone mode";
    $("#runtimeTitleState").textContent = running ? "RUNNING" : state.runtimeSnapshot.compiled ? "STOPPED" : "NOT COMPILED";
    $("#runtimeOutputList").innerHTML = Object.entries(state.runtimeSnapshot.outputs || {})
      .map(([name, value]) => `<div class="property-row"><span>${escapeHtml(name)}</span><strong>${value ? "TRUE" : "FALSE"}</strong></div>`)
      .join("") || `<div class="selection-empty">Compile the factory program to see its output image.</div>`;
    const counterRows = Object.entries(state.runtimeSnapshot.counters || {})
      .map(([name, counter]) => `<div class="property-row"><span>CTU ${escapeHtml(name)}</span><strong>CV ${counter.CV} / PV ${counter.PV} · Q ${counter.Q ? "TRUE" : "FALSE"}</strong></div>`)
      .join("");
    const timerRows = Object.entries(state.runtimeSnapshot.timers || {})
      .map(([name, timer]) => `<div class="property-row"><span>TON ${escapeHtml(name)}</span><strong>ET ${timer.ET} / PT ${timer.PT} ms · Q ${timer.Q ? "TRUE" : "FALSE"}</strong></div>`)
      .join("");
    $("#runtimeCounterList").innerHTML = counterRows + timerRows;
    renderRuntimeInputs();
  }

  function renderRuntimeInputs() {
    const list = $("#runtimeInputList");
    if (!list) return;
    const inputs = state.project.tags.filter(tag => tag.scope === "input");
    const values = state.runtimeSnapshot.tag_values || state.runtimeSnapshot.inputs || {};
    const forced = state.runtimeSnapshot.forced_inputs || {};
    const renderKey = JSON.stringify(inputs.map(tag => {
      const machine = tag.source === "machine_status" ? getMachineRecord(tag.machineTag) : null;
      return [tag.name, tag.source, tag.machineTag, tag.zoneId, tag.slot, machine?.name];
    }));
    if (list.dataset.renderKey !== renderKey) {
      list.innerHTML = inputs.map(tag => {
        const machine = tag.source === "machine_status" ? getMachineRecord(tag.machineTag) : null;
        const machineName = machine?.name;
        const label = machineName || tag.name;
        const source = machine
          ? `${machine.tag} · ${tag.name}`
          : tag.source === "zone_capacity" ? tag.zoneId
            : tag.source === "zone_occupancy" ? `${tag.zoneId} product presence`
              : tag.source === "zone_slot" ? `${tag.zoneId} buffer slot ${tag.slot}`
                : tag.source === "zone_event" ? `${tag.zoneId} transfer event`
                  : tag.source === "runtime" ? "PLC CPU state"
                    : tag.source === "product_event" ? "Dispatch completion pulse"
                      : tag.source === "machine_status" ? tag.machineTag
                        : "Simulated input";
        const actions = tag.source === "runtime"
          ? `<span class="io-managed">PLC managed</span>`
          : `<button type="button" class="io-force-btn" data-force-action="set" data-force-tag="${escapeHtml(tag.name)}" data-force-value="true">TRUE</button>
             <button type="button" class="io-force-btn" data-force-action="set" data-force-tag="${escapeHtml(tag.name)}" data-force-value="false">FALSE</button>
             <button type="button" class="io-release-btn" data-force-action="release" data-force-tag="${escapeHtml(tag.name)}">Release</button>`;
        return `<div class="runtime-input-row${machine ? " mapped-machine-input" : ""}" data-runtime-tag="${escapeHtml(tag.name)}">
          <div class="io-tag"><strong>${escapeHtml(label)}</strong><small>${escapeHtml(source)}</small></div>
          <span class="io-value"></span>
          <div class="io-controls">${actions}</div>
        </div>`;
      }).join("") || `<div class="selection-empty">Compile a project with mapped inputs to use the virtual input image.</div>`;
      list.dataset.renderKey = renderKey;
    }

    list.querySelectorAll(".runtime-input-row").forEach(row => {
      const tagName = row.dataset.runtimeTag;
      const value = Boolean(values[tagName]);
      const isForced = Object.prototype.hasOwnProperty.call(forced, tagName);
      const valueElement = row.querySelector(".io-value");
      valueElement.classList.toggle("on", value);
      valueElement.textContent = `${value ? "TRUE" : "FALSE"}${isForced ? " · FORCED" : ""}`;
      row.querySelectorAll(".io-force-btn").forEach(button => {
        const active = isForced && Boolean(forced[tagName]) === (button.dataset.forceValue === "true");
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
        button.disabled = state.inputForcePending.has(tagName);
      });
      const releaseButton = row.querySelector(".io-release-btn");
      if (releaseButton) {
        releaseButton.disabled = !isForced || state.inputForcePending.has(tagName);
      }
    });
    $("#releaseAllForcesBtn").disabled = Object.keys(forced).length === 0;
  }

  function renderLadderRuntime() {
    const block = getMainBlock();
    const tagValues = state.runtimeSnapshot.tag_values || {};
    const running = state.runtimeSnapshot.mode === "RUNNING";
    const maintenanceNotice = $("#plcMaintenanceNotice");
    const maintenanceZones = Object.values(state.runtimeSnapshot.maintenance_zones || {});
    if (maintenanceNotice) {
      const activeMaintenance = maintenanceZones.filter(item => item.status === "scheduled" || item.status === "due");
      maintenanceNotice.hidden = activeMaintenance.length === 0;
      maintenanceNotice.textContent = activeMaintenance.map(item => {
        const countdown = item.seconds_remaining < 0
          ? `overdue ${Math.floor(Math.abs(item.seconds_remaining) / 60)}m`
          : `due in ${Math.floor(item.seconds_remaining / 60)}m`;
        return item.shutdown
          ? `${item.zone_id} MAINTENANCE HOLD · ${countdown}`
          : item.manual_override
            ? `${item.zone_id} OVERDUE · OPERATOR OVERRIDE · ${countdown}`
            : `${item.zone_id} MAINTENANCE SCHEDULED · ${countdown}`;
      }).join("  |  ");
    }
    const cardsByNetworkId = new Map(
      $$(".network-card").map(card => [card.dataset.networkId, card])
    );
    block.networks.forEach(network => {
      const card = cardsByNetworkId.get(network.id);
      if (!card) return;
      const wires = $$(".rung-wire", card);
      const tagValues = state.runtimeSnapshot.tag_values || {};
      let rungPowered = running;
      $(".power-rail", card).classList.toggle("energized", running);
      $(".power-rail.right", card).classList.remove("energized");
      wires.forEach((wire, index) => wire.classList.toggle("energized", index === 0 && rungPowered));
      network.instructions.forEach((instruction, index) => {
        const element = $(`.rung-component[data-instruction-id="${instruction.id}"]`, card);
        if (!element) return;
        if (instruction.type === "branch") {
          const branchPowered = instruction.branches.some(path => path.every(contact => (
            contact.type === "contact"
              ? Boolean(tagValues[contact.tag])
              : !Boolean(tagValues[contact.tag])
          )));
          element.classList.toggle("energized", rungPowered && branchPowered);
          instruction.branches.forEach((path, pathIndex) => {
            const pathElement = $$(".branch-path", element)[pathIndex];
            let pathPowered = rungPowered;
            path.forEach(contact => {
              const contactElement = $(`.ladder-instruction[data-instruction-id="${contact.id}"]`, pathElement);
              const tagValue = Boolean(tagValues[contact.tag]);
              const conducts = contact.type === "contact" ? tagValue : !tagValue;
              paintInstruction(contactElement, contact, tagValue, pathPowered && conducts);
              pathPowered = pathPowered && conducts;
            });
            pathElement.classList.toggle("energized", pathPowered);
          });
          rungPowered = rungPowered && branchPowered;
        } else {
          const tagValue = Boolean(tagValues[instruction.tag]);
          const contactClosed = instruction.type === "contact" ? tagValue
            : instruction.type === "nc" ? !tagValue
              : true;
          paintInstruction(element, instruction, tagValue, rungPowered && contactClosed);
          if (instruction.type === "contact" || instruction.type === "nc") {
            rungPowered = rungPowered && contactClosed;
          }
        }
        if (wires[index + 1]) wires[index + 1].classList.toggle("energized", rungPowered);
      });
      $(".power-rail.right", card).classList.toggle("energized", rungPowered);
    });
  }

  function paintInstruction(element, instruction, tagValue, energized) {
    if (!element) return;
    element.classList.toggle("energized", energized);
    element.classList.toggle("tag-true", tagValue);
    const forced = Object.prototype.hasOwnProperty.call(state.runtimeSnapshot.forced_inputs || {}, instruction.tag);
    element.classList.toggle("input-forced", forced);
    const value = $(".instruction-state", element);
    value.textContent = tagValue ? "TRUE" : "FALSE";
    value.classList.toggle("value-true", tagValue);
    const definition = getTagDefinition(instruction.tag);
    const machineName = definition?.source === "machine_status" ? getMachineName(definition.machineTag) : null;
    const tagLabel = machineName ? `${machineName} (${instruction.tag})` : instruction.tag;
    const counter = state.runtimeSnapshot.counters?.[instruction.id];
    const timer = state.runtimeSnapshot.timers?.[instruction.id];
    const interactionHint = element.classList.contains("switchable-input")
      ? state.runtimeSnapshot.mode === "RUNNING"
        ? " · Click to toggle; Shift-click to select. Release in Runtime Information."
        : " · Start PLC, then click contact to toggle."
      : "";
    const instructionTitle = instruction.type === "ctu"
      ? `${tagLabel}: ${tagValue ? "TRUE" : "FALSE"} · CV ${counter?.CV ?? 0} / PV ${instruction.preset}`
      : instruction.type === "ton"
        ? `${tagLabel}: ${tagValue ? "TRUE" : "FALSE"} · ET ${timer?.ET ?? 0} / PT ${instruction.presetMs} ms`
        : `${tagLabel}: ${tagValue ? "TRUE" : "FALSE"}${forced ? " · FORCED" : ""}`;
    element.title = `${instructionTitle}${interactionHint}`;
  }

  function setDirty(dirty = true) {
    state.dirty = dirty;
    $("#unsavedDot").classList.toggle("visible", dirty);
    $("#saveState").textContent = dirty ? "Unsaved changes" : "All changes saved";
    if (dirty) {
      state.lastCompiled = false;
      if (state.runtimeSnapshot.mode === "RUNNING" && !state.stopPending) {
        state.stopPending = true;
        runtimeRequest("/api/plc/runtime/stop", "POST")
          .then(() => setMessage("PLC stopped because the project was edited. Compile again before restarting."))
          .catch(error => setMessage(`Could not stop PLC after project edit: ${error.message}`, "error"))
          .finally(() => { state.stopPending = false; });
      }
    }
    updateHistoryButtons();
    updateInspector();
    updateRuntimeControls();
  }

  function recordUndo() {
    state.undoStack.push(JSON.stringify(state.project));
    if (state.undoStack.length > 50) state.undoStack.shift();
    state.redoStack.length = 0;
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    $("#undoBtn").disabled = state.undoStack.length === 0;
    $("#redoBtn").disabled = state.redoStack.length === 0;
  }

  function applyHistory(stack, opposite) {
    if (!stack.length) return;
    opposite.push(JSON.stringify(state.project));
    state.project = JSON.parse(stack.pop());
    state.selectedNetworkId = getMainBlock().networks[0]?.id || null;
    state.selectedInstructionId = null;
    syncProjectName();
    setDirty(true);
    renderLadder();
    setMessage("Project edit history restored. Compile before runtime use.");
  }

  function undo() {
    applyHistory(state.undoStack, state.redoStack);
  }

  function redo() {
    applyHistory(state.redoStack, state.undoStack);
  }

  function getMainBlock() {
    return state.project.blocks.find(block => block.id === "OB1_Main");
  }

  function getNetwork(networkId) {
    return getMainBlock().networks.find(network => network.id === networkId);
  }

  function findInstruction(instructionId) {
    function findInList(network, instructions, branchOwner = null) {
      for (let index = 0; index < instructions.length; index += 1) {
        const instruction = instructions[index];
        if (instruction.id === instructionId) {
          return { network, instruction, list: instructions, index, branchOwner };
        }
        if (instruction.type === "branch") {
          for (const path of instruction.branches) {
            const found = findInList(network, path, instruction);
            if (found) return found;
          }
        }
      }
      return null;
    }
    for (const network of getMainBlock().networks) {
      const found = findInList(network, network.instructions);
      if (found) return found;
    }
    return null;
  }

  function markEdited(message = "Project modified. Compile to validate the current ladder structure.") {
    setDirty(true);
    renderLadder();
    setMessage(message);
  }

  function switchView(view) {
    const target = $(`#view-${view}`);
    if (!target) return;
    state.activeView = view;
    ensureEditorTab(view);
    $$(".workspace-view").forEach(panel => panel.classList.toggle("active", panel === target));
    $$(".editor-tab").forEach(tab => tab.classList.toggle("active", tab.dataset.view === view));
    $$(".tree-row").forEach(row => row.classList.toggle("selected", row.dataset.view === view));
    if (view === "ladder") renderLadderRuntime();
    if (view === "tags") renderTags();
    if (view === "watch") renderWatch();
    if (view === "crossref") renderCrossReferences();
    if (view === "alarms") renderAlarms();
    $("#ladderTasks").classList.toggle("hidden", view !== "ladder");
    updateInspector();
  }

  function ensureEditorTab(view) {
    const tabs = $("#editorTabs");
    let tab = $(`.editor-tab[data-view="${view}"]`, tabs);
    if (tab) return tab;
    const labels = {
      hardware: ["▤", "Device Configuration", "blue"],
      devices: ["◇", "Devices & Networks", "blue"],
      watch: ["◉", "Watch Tables", "green"],
      types: ["◇", "PLC Data Types", "amber"],
      crossref: ["⇄", "Cross References", "blue"],
      alarms: ["⚠", "Factory Alarms", "amber"],
      runtime: ["ⓘ", "Runtime Information", "red"]
    };
    const [glyph, label, tone] = labels[view] || ["▤", view, ""];
    tab = document.createElement("button");
    tab.type = "button";
    tab.className = "editor-tab";
    tab.dataset.view = view;
    const mark = document.createElement("span");
    mark.className = `tab-glyph ${tone}`;
    mark.textContent = glyph;
    tab.append(mark, document.createTextNode(label));
    const close = document.createElement("span");
    close.className = "tab-close";
    close.textContent = "×";
    tab.append(close);
    tabs.appendChild(tab);
    tab.addEventListener("click", event => {
      if (event.target.closest(".tab-close")) {
        closeEditorTab(view);
        return;
      }
      switchView(view);
    });
    return tab;
  }

  function closeEditorTab(view) {
    if (view === "ladder") {
      showToast("OB1_Main is the primary program editor and cannot be closed.");
      return;
    }
    const tab = $(`.editor-tab[data-view="${view}"]`);
    if (tab) tab.remove();
    if (state.activeView === view) switchView("ladder");
  }

  function getNetworkZoneCode(network) {
    const idMatch = /^NW_ZONE_([A-L])(?:_|$)/.exec(network.id || "");
    if (idMatch) return idMatch[1];
    const titleMatch = /^ZONE-([A-L])(?:\s|·|-|$)/i.exec(network.title || "");
    return titleMatch ? titleMatch[1].toUpperCase() : null;
  }

  function orderNetworksZoneWise(networks) {
    if (!networks.some(network => getNetworkZoneCode(network))) return networks;
    const systemNetworks = [];
    const zoneNetworks = new Map();
    const additionalNetworks = [];
    networks.forEach(network => {
      const zoneCode = getNetworkZoneCode(network);
      if (zoneCode) {
        if (!zoneNetworks.has(zoneCode)) zoneNetworks.set(zoneCode, []);
        zoneNetworks.get(zoneCode).push(network);
      } else if (/^NW_(?:RUN|SYSTEM|BATCH)_/.test(network.id || "")) {
        systemNetworks.push(network);
      } else {
        additionalNetworks.push(network);
      }
    });
    const ordered = [...systemNetworks];
    "ABCDEFGHIJKL".split("").forEach(zoneCode => {
      ordered.push(...(zoneNetworks.get(zoneCode) || []));
    });
    ordered.push(...additionalNetworks);
    return ordered;
  }

  function getNetworkGroup(network) {
    const zoneCode = getNetworkZoneCode(network);
    if (zoneCode) {
      const zoneId = `ZONE-${zoneCode}`;
      const zone = state.zones.find(item => item.id === zoneId);
      return { id: zoneId, title: `${zoneId} · ${zone?.name || "Factory zone"}` };
    }
    if (/^NW_(?:RUN|SYSTEM|BATCH)_/.test(network.id || "")) {
      return { id: "SYSTEM", title: "SYSTEM & PRODUCTION CONTROL" };
    }
    return { id: "ADDITIONAL", title: "ADDITIONAL NETWORKS" };
  }

  function renderLadder() {
    const block = getMainBlock();
    const list = $("#networkList");
    block.networks.splice(0, block.networks.length, ...orderNetworksZoneWise(block.networks));
    list.innerHTML = "";
    $("#ladderEmpty").classList.toggle("visible", block.networks.length === 0);
    $("#networkProperty").textContent = block.networks.length;
    $(".block-state").textContent = String(block.networks.length);

    let activeGroupId = null;
    let activeGroup = null;
    block.networks.forEach((network, index) => {
      const group = getNetworkGroup(network);
      if (group.id !== activeGroupId) {
        activeGroup = document.createElement("section");
        activeGroup.className = "network-zone-group";
        activeGroup.dataset.zoneGroup = group.id;
        const heading = document.createElement("div");
        heading.className = "network-zone-heading";
        heading.innerHTML = `<h2>${escapeHtml(group.title)}</h2><span class="network-zone-count"></span>`;
        activeGroup.appendChild(heading);
        list.appendChild(activeGroup);
        activeGroupId = group.id;
      }
      const card = document.createElement("article");
      card.className = `network-card${state.selectedNetworkId === network.id ? " selected-network" : ""}`;
      card.dataset.networkId = network.id;
      card.dataset.zoneId = group.id.startsWith("ZONE-") ? group.id : "";
      const head = document.createElement("div");
      head.className = "network-head";
      head.innerHTML = `<span class="network-number">Network ${index + 1}</span><input class="network-title-input" aria-label="Network title" value="${escapeHtml(network.title)}" maxlength="100"><div class="network-tools"><button type="button" class="network-delete" title="Delete network" aria-label="Delete network">×</button></div>`;
      card.appendChild(head);
      const titleInput = $(".network-title-input", head);
      titleInput.addEventListener("focus", recordUndo, { once: true });
      titleInput.addEventListener("input", () => {
        network.title = titleInput.value;
        setDirty(true);
      });
      titleInput.addEventListener("change", () => {
        setMessage("Network title updated.");
      });
      $(".network-delete", head).addEventListener("click", () => deleteNetwork(network.id));

      const comment = document.createElement("input");
      comment.className = "network-comment";
      comment.placeholder = "Add a network comment…";
      comment.value = network.comment || "";
      comment.setAttribute("aria-label", "Network comment");
      comment.addEventListener("focus", recordUndo, { once: true });
      comment.addEventListener("input", () => {
        network.comment = comment.value;
        setDirty(true);
      });
      card.appendChild(comment);

      const diagram = document.createElement("div");
      diagram.className = "ladder-diagram";
      diagram.setAttribute("role", "group");
      diagram.setAttribute("aria-label", `Ladder network ${index + 1}`);
      const left = document.createElement("div");
      left.className = "power-rail";
      const rung = document.createElement("div");
      rung.className = "rung";
      const right = document.createElement("div");
      right.className = "power-rail right";
      rung.appendChild(makeWire());
      network.instructions.forEach(instruction => {
        rung.appendChild(instruction.type === "branch"
          ? makeBranchElement(instruction, network)
          : makeInstructionElement(instruction, network));
        rung.appendChild(makeWire());
      });
      diagram.append(left, rung, right);
      card.appendChild(diagram);
      card.addEventListener("click", event => {
        if (event.target.closest("input,button")) return;
        state.selectedNetworkId = network.id;
        state.selectedInstructionId = null;
        $$(".network-card").forEach(item => item.classList.toggle("selected-network", item === card));
        updateInspector();
      });
      activeGroup.appendChild(card);
      const count = activeGroup.querySelector(".network-zone-count");
      count.textContent = `${activeGroup.querySelectorAll(".network-card").length} NETWORKS`;
    });
    updateInspector();
    renderLadderRuntime();
  }

  function makeWire() {
    const wire = document.createElement("span");
    wire.className = "rung-wire";
    return wire;
  }

  function makeBranchElement(branch, network) {
    const element = document.createElement("div");
    element.className = "parallel-branch rung-component";
    element.dataset.instructionId = branch.id;
    element.setAttribute("role", "group");
    element.setAttribute("aria-label", "Parallel OR branch");
    const junctionLeft = document.createElement("span");
    junctionLeft.className = "branch-junction left";
    const junctionRight = document.createElement("span");
    junctionRight.className = "branch-junction right";
    const paths = document.createElement("div");
    paths.className = "branch-paths";
    branch.branches.forEach(path => {
      const pathElement = document.createElement("div");
      pathElement.className = "branch-path";
      path.forEach(instruction => pathElement.appendChild(makeInstructionElement(instruction, network)));
      paths.appendChild(pathElement);
    });
    const title = document.createElement("span");
    title.className = "branch-label";
    title.textContent = "OR";
    element.append(junctionLeft, paths, junctionRight, title);
    return element;
  }

  function makeInstructionElement(instruction, network) {
    const element = document.createElement("div");
    const definition = getTagDefinition(instruction.tag);
    const machineName = definition?.source === "machine_status" ? getMachineName(definition.machineTag) : null;
    const instructionLabel = instruction.tag || "Unassigned";
    const displayName = machineName || instructionLabel.split(".").pop();
    const kind = {
      contact: "Normally open contact",
      nc: "Normally closed contact",
      coil: "Output coil",
      set: "Set latch",
      reset: "Reset latch",
      ctu: "Count-up counter",
      ton: "On-delay timer"
    }[instruction.type] || "Ladder instruction";
    const switchableInput = ["contact", "nc"].includes(instruction.type) && isSwitchableContact(instruction.tag);
    const contactSymbol = `<svg class="symbol contact-symbol" viewBox="0 0 100 24" aria-hidden="true"><path d="M0 12h46M54 12h46M47 3v18M53 3v18"${instruction.type === "nc" ? ' /><path d="M44 21 56 3"' : ""} /></svg>`;
    const coilSymbol = `<svg class="symbol coil-symbol" viewBox="0 0 100 24" aria-hidden="true"><path d="M0 12h38M62 12h38M39 3c-6 4-6 14 0 18M61 3c6 4 6 14 0 18"/></svg>`;
    const symbol = instruction.type === "contact" || instruction.type === "nc"
      ? contactSymbol
      : instruction.type === "coil" || instruction.type === "set" || instruction.type === "reset"
        ? coilSymbol
        : "";
    let instructionMarkup;
    if (instruction.type === "ton" || instruction.type === "ctu") {
      const isTimer = instruction.type === "ton";
      const blockName = isTimer ? "TON" : "CTU";
      const valueLine = isTimer ? `PT ${instruction.presetMs} ms` : `PV ${instruction.preset}`;
      const inputPins = isTimer ? ["IN", valueLine] : ["CU", "R", valueLine];
      const outputPins = isTimer ? ["Q", "ET"] : ["Q", "CV"];
      instructionMarkup = `<span class="instruction-tag">${escapeHtml(instructionLabel)}</span>
      <div class="instruction-box function-box">
        <span class="function-title">${blockName}</span>
        <div class="function-pins"><span class="function-inputs">${inputPins.map(pin => `<span>${pin}</span>`).join("")}</span><span class="function-outputs">${outputPins.map(pin => `<span>${pin}</span>`).join("")}</span></div>
        <span class="instruction-state">FALSE</span>
      </div><span class="instruction-name">${escapeHtml(displayName)}</span>`;
    } else {
      const coilLabel = instruction.type === "set" ? "S" : instruction.type === "reset" ? "R" : "";
      instructionMarkup = `<div class="instruction-box">
        <span class="instruction-tag">${escapeHtml(instructionLabel)}</span>
        ${symbol}
        <span class="instruction-name">${escapeHtml(displayName)}</span>
        ${coilLabel ? `<span class="coil-mode">${coilLabel}</span>` : ""}
        <span class="instruction-state">FALSE</span>
      </div>`;
    }
    const isFunction = instruction.type === "ctu" || instruction.type === "ton";
    element.className = `ladder-instruction rung-component${state.selectedInstructionId === instruction.id ? " selected-instruction" : ""}${switchableInput ? " switchable-input" : ""}${isFunction ? " function-instruction" : ""}`;
    element.dataset.instructionId = instruction.id;
    element.dataset.tag = instruction.tag || "";
    element.dataset.instructionType = instruction.type;
    element.tabIndex = 0;
    element.setAttribute("role", "button");
    element.setAttribute("aria-label", switchableInput
      ? `${kind}: ${instructionLabel}${machineName ? ` (${instruction.tag})` : ""}; click while running to toggle the virtual input; Shift-click to select`
      : `${kind}: ${instructionLabel}${machineName ? ` (${instruction.tag})` : ""}`);
    if (switchableInput) {
      element.title = `While RUNNING, click to toggle ${instructionLabel}. The PLC address is ${instruction.tag}. Release forces in Runtime Information.`;
    }
    element.innerHTML = `${instructionMarkup}<button class="instruction-delete" type="button" title="Remove instruction" aria-label="Remove instruction">×</button>`;
    element.addEventListener("click", event => {
      event.stopPropagation();
      if (event.target.closest(".instruction-delete")) {
        const found = findInstruction(instruction.id);
        if (!found) return;
        found.list.splice(found.index, 1);
        if (found.branchOwner) {
          found.branchOwner.branches = found.branchOwner.branches.filter(path => path.length > 0);
          if (found.branchOwner.branches.length < 2) {
            const branchInstruction = findInstruction(found.branchOwner.id);
            if (branchInstruction) branchInstruction.list.splice(branchInstruction.index, 1);
          }
        }
        state.selectedInstructionId = null;
        markEdited("Instruction removed.");
        return;
      }
      if (
        switchableInput
        && state.runtimeSnapshot.mode === "RUNNING"
        && !event.shiftKey
      ) {
        void toggleLadderInput(instruction.tag);
        return;
      }
      state.selectedInstructionId = instruction.id;
      state.selectedNetworkId = network.id;
      $$(".ladder-instruction").forEach(item => item.classList.toggle("selected-instruction", item === element));
      updateInspector();
    });
    element.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        element.click();
      }
    });
    return element;
  }

  function addNetwork() {
    recordUndo();
    const block = getMainBlock();
    const id = `NW_${Date.now().toString(36)}`;
    const network = {
      id,
      title: `Network ${block.networks.length + 1}`,
      comment: "",
      instructions: []
    };
    block.networks.push(network);
    state.selectedNetworkId = id;
    state.selectedInstructionId = null;
    markEdited("Network added. Add supported contacts, coils, latches, or a CTU counter.");
    $("#ladderScroller").scrollTop = $("#ladderScroller").scrollHeight;
  }

  async function deleteNetwork(id) {
    const block = getMainBlock();
    const confirmed = await showAppDialog({
      title: "Delete network?",
      message: "This removes the selected ladder network from the open project.",
      needsInput: false,
      confirmText: "Delete"
    });
    if (!confirmed) return;
    recordUndo();
    block.networks = block.networks.filter(network => network.id !== id);
    if (state.selectedNetworkId === id) state.selectedNetworkId = block.networks[0]?.id || null;
    state.selectedInstructionId = null;
    markEdited("Network deleted.");
  }

  async function addInstruction(type) {
    const network = getNetwork(state.selectedNetworkId) || getMainBlock().networks[getMainBlock().networks.length - 1];
    if (!network) {
      showToast("Create a network before inserting ladder instructions.", "error");
      return;
    }
    if (type === "branch") {
      const tags = await showAppDialog({
        title: "Add parallel OR branch",
        message: "Enter two or more existing BOOL tags separated by commas. Each tag becomes a parallel normally-open path.",
        inputLabel: "Contact tags",
        placeholder: "e.g. System.StartPB, System.AutoRequest",
        confirmText: "Add branch"
      });
      if (tags === null) return;
      const branchTags = tags.split(",").map(tag => tag.trim()).filter(Boolean);
      if (branchTags.length < 2 || branchTags.some(tag => (
        !/^[A-Za-z_][A-Za-z0-9_.]{0,62}$/.test(tag)
        || !state.project.tags.some(item => item.name.toLowerCase() === tag.toLowerCase())
      ))) {
        showToast("A parallel branch needs at least two existing BOOL tag names.", "error");
        return;
      }
      recordUndo();
      const id = `BR_${Date.now().toString(36)}`;
      const branchInstruction = {
        id,
        type: "branch",
        branches: branchTags.map((tag, index) => [{
          id: `${id}_P${index + 1}`,
          type: "contact",
          tag: state.project.tags.find(item => item.name.toLowerCase() === tag.toLowerCase()).name
        }])
      };
      const outputTypes = ["coil", "set", "reset", "ctu", "ton"];
      const outputIndex = network.instructions.findIndex(item => outputTypes.includes(item.type));
      network.instructions.splice(outputIndex < 0 ? network.instructions.length : outputIndex, 0, branchInstruction);
      state.selectedInstructionId = null;
      markEdited("Parallel OR branch inserted. The runtime evaluates each leg and energizes the rung when any path conducts.");
      return;
    }

    const outputTypes = ["coil", "set", "reset", "ctu", "ton"];
    if (outputTypes.includes(type) && network.instructions.some(item => outputTypes.includes(item.type))) {
      showToast("A network can contain only one output instruction.", "error");
      return;
    }
    const selected = state.selectedInstructionId ? findInstruction(state.selectedInstructionId) : null;
    const targetList = selected && selected.network === network && selected.branchOwner && !outputTypes.includes(type)
      ? selected.list
      : network.instructions;
    const tag = await showAppDialog({
      title: "Assign internal BOOL tag",
      message: "Assign a mapped virtual I/O tag or create an internal Boolean. Equipment records themselves are not ladder operands.",
      value: "",
      inputLabel: "Tag name",
      placeholder: "e.g. Internal.StartRequest",
      confirmText: "Use tag"
    });
    if (tag === null) return;
    const cleanTag = tag.trim();
    if (!/^[A-Za-z_][A-Za-z0-9_.]{0,62}$/.test(cleanTag)) {
      showToast("Use a valid tag name: start with a letter/underscore; use letters, numbers, underscores, or dots.", "error");
      return;
    }
    if (state.machines.some(machine => machine.tag.toLowerCase() === cleanTag.toLowerCase())) {
      showToast("That identifier is an equipment record, not a PLC BOOL signal. Use an internal BOOL tag.", "error");
      return;
    }
    const existing = state.project.tags.find(item => item.name.toLowerCase() === cleanTag.toLowerCase());
    if (existing && existing.dataType !== "BOOL") {
      showToast("The selected internal tag is not BOOL.", "error");
      return;
    }
    if (outputTypes.includes(type) && existing && existing.scope === "input") {
      showToast("An input tag cannot be written by an output instruction.", "error");
      return;
    }
    recordUndo();
    if (!existing) {
      state.project.tags.push({
        id: `internal:${cleanTag}`,
        name: cleanTag,
        dataType: "BOOL",
        scope: "internal",
        initialValue: false,
        comment: "Internal PLC Boolean; not connected to a Digital Twin signal."
      });
    }
    const instruction = { id: `INS_${Date.now().toString(36)}`, type, tag: cleanTag };
    if (type === "ctu") {
      instruction.preset = 10;
      instruction.resetTag = state.project.tags.some(item => item.name === "Production.CounterResetPB")
        ? "Production.CounterResetPB"
        : "Internal.CounterResetPB";
      if (!state.project.tags.some(item => item.name === instruction.resetTag)) {
        state.project.tags.push({
          id: `input:${instruction.resetTag}`,
          name: instruction.resetTag,
          dataType: "BOOL",
          scope: "input",
          initialValue: false,
          source: "simulated",
          comment: "Virtual counter reset input."
        });
      }
    }
    if (type === "ton") instruction.presetMs = 5000;
    if (outputTypes.includes(type)) targetList.push(instruction);
    else {
      if (targetList !== network.instructions) {
        targetList.push(instruction);
      } else {
        const coilIndex = network.instructions.findIndex(item => outputTypes.includes(item.type));
        if (coilIndex < 0) network.instructions.push(instruction);
        else network.instructions.splice(coilIndex, 0, instruction);
      }
    }
    state.selectedNetworkId = network.id;
    state.selectedInstructionId = instruction.id;
    markEdited("Ladder instruction inserted. Compile validates the supported BOOL Ladder instructions.");
  }

  async function changeSelectedTag() {
    if (!state.selectedInstructionId) return;
    const found = findInstruction(state.selectedInstructionId);
    if (!found) return;
    const tag = await showAppDialog({
      title: "Change internal BOOL tag",
      message: "Select a mapped BOOL input/output or an internal BOOL. Raw equipment records are not ladder operands.",
      value: found.instruction.tag || "",
      inputLabel: "Tag name",
      placeholder: "e.g. Internal.StartRequest",
      confirmText: "Apply"
    });
    if (tag === null) return;
    const cleanTag = tag.trim();
    if (!/^[A-Za-z_][A-Za-z0-9_.]{0,62}$/.test(cleanTag) || state.machines.some(machine => machine.tag.toLowerCase() === cleanTag.toLowerCase())) {
      showToast("Use a mapped or internal BOOL identifier; equipment records are not Boolean signals.", "error");
      return;
    }
    const existing = state.project.tags.find(item => item.name.toLowerCase() === cleanTag.toLowerCase());
    if (existing && existing.dataType !== "BOOL") {
      showToast("The selected internal tag is not BOOL.", "error");
      return;
    }
    if (["coil", "set", "reset", "ctu", "ton"].includes(found.instruction.type) && existing && existing.scope === "input") {
      showToast("An input tag cannot be written by an output instruction.", "error");
      return;
    }
    recordUndo();
    if (!existing) state.project.tags.push({ id: `internal:${cleanTag}`, name: cleanTag, dataType: "BOOL", scope: "internal", initialValue: false, comment: "Internal PLC Boolean; not connected to a Digital Twin signal." });
    found.instruction.tag = cleanTag;
    markEdited("Instruction tag updated.");
  }

  async function compileProject() {
    const errors = [];
    const block = getMainBlock();
    if (!block || block.type !== "OB" || block.language !== "LAD") errors.push("OB1_Main must be a Ladder organization block.");
    if (!block || block.networks.length === 0) errors.push("OB1_Main has no networks.");
    const names = new Set();
    const instructionIds = new Set();
    state.project.tags.forEach((tag, index) => {
      const key = tag.name.toLowerCase();
      if (names.has(key)) errors.push(`Tag ${index + 1}: duplicate internal tag "${tag.name}".`);
      names.add(key);
    });

    function validateInstruction(instruction, networkIndex, instructionIndex, inBranch = false) {
      const outputTypes = ["coil", "set", "reset", "ctu", "ton"];
      const supportedTypes = ["contact", "nc", "branch", ...outputTypes];
      if (!instruction || !supportedTypes.includes(instruction.type)) {
        errors.push(`Network ${networkIndex}, instruction ${instructionIndex + 1}: unsupported instruction.`);
        return;
      }
      if (!instruction.id || instructionIds.has(instruction.id)) {
        errors.push(`Network ${networkIndex}, instruction ${instructionIndex + 1}: missing or duplicate instruction ID.`);
      }
      instructionIds.add(instruction.id);

      if (instruction.type === "branch") {
        if (inBranch || !Array.isArray(instruction.branches) || instruction.branches.length < 2) {
          errors.push(`Network ${networkIndex}, instruction ${instructionIndex + 1}: parallel branch must have at least two paths.`);
          return;
        }
        instruction.branches.forEach((path, pathIndex) => {
          if (!Array.isArray(path) || path.length === 0) {
            errors.push(`Network ${networkIndex}, branch path ${pathIndex + 1}: path cannot be empty.`);
            return;
          }
          path.forEach(contact => {
            if (!contact || !["contact", "nc"].includes(contact.type)) {
              errors.push(`Network ${networkIndex}, branch path ${pathIndex + 1}: paths may contain N.O./N.C. contacts only.`);
              return;
            }
            validateInstruction(contact, networkIndex, instructionIndex, true);
          });
        });
        return;
      }

      if (!instruction.tag || !names.has(instruction.tag.toLowerCase())) {
        errors.push(`Network ${networkIndex}, instruction ${instructionIndex + 1}: undefined BOOL tag "${instruction.tag || ""}".`);
      } else {
        const tag = state.project.tags.find(item => item.name.toLowerCase() === instruction.tag.toLowerCase());
        if (tag.dataType !== "BOOL") errors.push(`Network ${networkIndex}, instruction ${instructionIndex + 1}: "${instruction.tag}" must be BOOL.`);
        if (outputTypes.includes(instruction.type) && tag.scope === "input") {
          errors.push(`Network ${networkIndex}, instruction ${instructionIndex + 1}: output cannot write input "${instruction.tag}".`);
        }
      }
      if (inBranch && !["contact", "nc"].includes(instruction.type)) {
        errors.push(`Network ${networkIndex}, instruction ${instructionIndex + 1}: branches may contain contacts only.`);
      }
      if (instruction.type === "ctu") {
        if (!Number.isInteger(instruction.preset) || instruction.preset < 1 || instruction.preset > 1000000) {
          errors.push(`Network ${networkIndex}, instruction ${instructionIndex + 1}: CTU preset must be an integer from 1 to 1,000,000.`);
        }
        if (!instruction.resetTag || !names.has(instruction.resetTag.toLowerCase())) {
          errors.push(`Network ${networkIndex}, instruction ${instructionIndex + 1}: CTU reset tag is undefined.`);
        }
      }
      if (instruction.type === "ton" && (!Number.isInteger(instruction.presetMs) || instruction.presetMs < 1 || instruction.presetMs > 3600000)) {
        errors.push(`Network ${networkIndex}, instruction ${instructionIndex + 1}: TON preset must be between 1 and 3,600,000 ms.`);
      }
    }

    (block?.networks || []).forEach((network, index) => {
      if (!network.title.trim()) errors.push(`Network ${index + 1}: title is required.`);
      if (!network.instructions.length) errors.push(`Network ${index + 1}: no instructions to validate.`);
      const outputTypes = ["coil", "set", "reset", "ctu", "ton"];
      const outputIndices = network.instructions
        .map((instruction, instructionIndex) => outputTypes.includes(instruction.type) ? instructionIndex : -1)
        .filter(instructionIndex => instructionIndex >= 0);
      if (outputIndices.length !== 1 || outputIndices[0] !== network.instructions.length - 1) {
        errors.push(`Network ${index + 1}: each rung must end with exactly one output instruction.`);
      }
      network.instructions.forEach((instruction, instructionIndex) => validateInstruction(instruction, index + 1, instructionIndex));
    });

    if (errors.length) {
      state.lastCompiled = false;
      $("#compileProperty").textContent = "Validation failed";
      $("#compileProperty").style.color = "var(--red)";
      setMessage(`${errors.length} validation error${errors.length === 1 ? "" : "s"}. See diagnostics.`, "error");
      renderDiagnostics(errors);
      updateRuntimeControls();
      showToast(`Validation found ${errors.length} issue${errors.length === 1 ? "" : "s"}.`, "error");
      return false;
    }
    try {
      await runtimeRequest("/api/plc/runtime/compile", "POST", { project: state.project });
      state.lastCompiled = true;
      $("#compileProperty").textContent = "Compiled executable";
      $("#compileProperty").style.color = "var(--green)";
      setMessage("Factory Ladder program compiled by the server runtime.");
      renderDiagnostics([]);
      updateRuntimeControls();
      showToast("Factory Ladder program compiled.");
      return true;
    } catch (error) {
      state.lastCompiled = false;
      $("#compileProperty").textContent = "Compile failed";
      $("#compileProperty").style.color = "var(--red)";
      setMessage(`Server compile failed: ${error.message}`, "error");
      renderDiagnostics([error.message]);
      updateRuntimeControls();
      showToast("Server compile failed.", "error");
      return false;
    }
  }

  function renderDiagnostics(errors) {
    const message = errors.length
      ? errors.join("  ·  ")
      : "Server compiler generated the executable Ladder scan image.";
    setMessage(message, errors.length ? "error" : "ready");
  }

  function updateInspector() {
    if (state.activeView !== "ladder") return;
    const selected = state.selectedInstructionId ? findInstruction(state.selectedInstructionId) : null;
    const panel = $("#selectedInstructionPanel");
    if (selected) {
      const { network, instruction } = selected;
      const labels = { contact: "Normally Open Contact", nc: "Normally Closed Contact", coil: "Output Coil", set: "Set Latch", reset: "Reset Latch", ctu: "Count Up", ton: "On-delay Timer" };
      const propertyHeading = instruction.type === "ctu" ? "CTU PROPERTIES" : instruction.type === "ton" ? "TON PROPERTIES" : "INSTRUCTION PROPERTIES";
      const instructionTag = getTagDefinition(instruction.tag);
      const mappedMachineName = instructionTag?.source === "machine_status" ? getMachineName(instructionTag.machineTag) : null;
      const counter = state.runtimeSnapshot.counters?.[instruction.id] || { CV: 0, PV: instruction.preset, Q: false };
      const timer = state.runtimeSnapshot.timers?.[instruction.id] || { ET: 0, PT: instruction.presetMs, Q: false };
      const settings = instruction.type === "ctu"
        ? `<div class="ctu-properties"><label class="ctu-property">PV<input id="ctuPresetInput" type="number" min="1" max="1000000" step="1" value="${instruction.preset}"></label><label class="ctu-property">Reset<select id="ctuResetTag">${state.project.tags.map(tag => `<option value="${escapeHtml(tag.name)}"${tag.name === instruction.resetTag ? " selected" : ""}>${escapeHtml(tag.name)}</option>`).join("")}</select></label><span class="ctu-live-value">CV ${counter.CV} / Q ${counter.Q ? "TRUE" : "FALSE"}</span><button class="small-btn" id="changeInstructionTagBtn">Change Q tag</button></div>`
        : instruction.type === "ton"
          ? `<div class="ctu-properties"><label class="ctu-property">PT ms<input id="tonPresetInput" type="number" min="1" max="3600000" step="1" value="${instruction.presetMs}"></label><span class="ctu-live-value">ET ${timer.ET} / Q ${timer.Q ? "TRUE" : "FALSE"}</span><button class="small-btn" id="changeInstructionTagBtn">Change Q tag</button></div>`
        : `<div class="property-row"><span>Type</span><strong>${labels[instruction.type] || "Instruction"}</strong></div>${mappedMachineName ? `<div class="property-row"><span>Twin machine</span><strong>${escapeHtml(mappedMachineName)}</strong></div><div class="property-row"><span>PLC tag</span><strong>${escapeHtml(instruction.tag)}</strong></div>` : `<div class="property-row"><span>Tag</span><strong>${escapeHtml(instruction.tag)}</strong></div>`}<button class="small-btn" id="changeInstructionTagBtn">Change tag</button>`;
      panel.innerHTML = `<div class="section-label">${propertyHeading} · ${escapeHtml(network.title)}</div>${settings}`;
      $("#changeInstructionTagBtn").addEventListener("click", changeSelectedTag);
      if (instruction.type === "ctu") {
        const presetInput = $("#ctuPresetInput");
        presetInput.addEventListener("focus", recordUndo, { once: true });
        presetInput.addEventListener("change", () => {
          const value = Number(presetInput.value);
          if (!Number.isInteger(value) || value < 1 || value > 1000000) {
            presetInput.value = String(instruction.preset);
            showToast("CTU preset must be an integer from 1 to 1,000,000.", "error");
            return;
          }
          instruction.preset = value;
          markEdited("CTU preset updated.");
        });
        const resetTag = $("#ctuResetTag");
        resetTag.addEventListener("focus", recordUndo, { once: true });
        resetTag.addEventListener("change", () => {
          instruction.resetTag = resetTag.value;
          markEdited("CTU reset input updated.");
        });
      } else if (instruction.type === "ton") {
        const presetInput = $("#tonPresetInput");
        presetInput.addEventListener("focus", recordUndo, { once: true });
        presetInput.addEventListener("change", () => {
          const value = Number(presetInput.value);
          if (!Number.isInteger(value) || value < 1 || value > 3600000) {
            presetInput.value = String(instruction.presetMs);
            showToast("TON preset must be between 1 and 3,600,000 ms.", "error");
            return;
          }
          instruction.presetMs = value;
          markEdited("TON preset updated.");
        });
      }
    } else if (state.selectedNetworkId) {
      const network = getNetwork(state.selectedNetworkId);
      const hasBranches = network?.instructions.some(instruction => instruction.type === "branch");
      panel.innerHTML = network ? `<div class="section-label">NETWORK PROPERTIES</div><div class="property-row"><span>Network</span><strong>${escapeHtml(network.title)}</strong></div><div class="property-row"><span>Instructions</span><strong>${network.instructions.length}</strong></div><div class="property-row"><span>Structure</span><strong>${hasBranches ? "Series + parallel branches" : "Series rung"}</strong></div>` : `<div class="section-label">SELECTION</div><div class="selection-empty">Select a network or instruction to view properties.</div>`;
    } else {
      panel.innerHTML = `<div class="section-label">SELECTION</div><div class="selection-empty">Select a network or instruction to view properties.</div>`;
    }
  }

  function saveProject() {
    try {
      state.project.metadata.updatedAt = new Date().toISOString();
      window.localStorage.setItem(PROJECT_KEY, JSON.stringify(state.project));
      setDirty(false);
      setMessage("Project saved to this browser's local storage.");
      showToast("Project saved locally.");
    } catch (error) {
      setMessage(`Could not save project: ${error.message}`, "error");
      showToast("Browser storage is unavailable or full.", "error");
    }
  }

  async function saveProjectAs() {
    const name = await showAppDialog({
      title: "Save project as",
      message: "Save a named copy in this browser. Project files can also be exported as versioned JSON.",
      value: `${state.project.metadata.name} copy`,
      inputLabel: "Project name",
      confirmText: "Save copy"
    });
    if (name === null) return;
    const cleanName = name.trim();
    if (!cleanName) {
      showToast("Project name cannot be empty.", "error");
      return;
    }
    state.project.metadata.name = cleanName;
    syncProjectName();
    saveProject();
  }

  function exportProject() {
    state.project.metadata.updatedAt = new Date().toISOString();
    const blob = new Blob([JSON.stringify(state.project, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${state.project.metadata.name.trim().replace(/[^a-z0-9-_]+/gi, "-") || "plc-project"}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage("Versioned JSON project exported.");
  }

  function importProjectFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        validateProjectShape(parsed);
        state.project = parsed;
        state.selectedNetworkId = getMainBlock().networks[0]?.id || null;
        state.selectedInstructionId = null;
        state.lastCompiled = false;
        syncProjectName();
        setDirty(true);
        renderLadder();
        renderTagSummary();
        renderCrossReferences();
        setMessage("Project opened. Compile to validate its ladder structure.");
        showToast("Project opened.");
      } catch (error) {
        showToast(`Could not open project: ${error.message}`, "error");
        setMessage(`Project import failed: ${error.message}`, "error");
      }
    };
    reader.onerror = () => {
      showToast("Could not read the selected project file.", "error");
      setMessage("Project file read failed.", "error");
    };
    reader.readAsText(file);
  }

  function validateProjectShape(project) {
    if (!project || project.format !== PROJECT_FORMAT || ![1, PROJECT_VERSION].includes(project.version)) {
      throw new Error("Unsupported project format or version.");
    }
    if (!project.metadata || typeof project.metadata.name !== "string" || !Array.isArray(project.tags) || !Array.isArray(project.blocks)) {
      throw new Error("Project metadata, tags, or blocks are missing.");
    }
    const tagNames = new Set();
    for (const tag of project.tags) {
      if (!tag || typeof tag.name !== "string" || !/^[A-Za-z_][A-Za-z0-9_.]{0,62}$/.test(tag.name) || tag.dataType !== "BOOL" || !["input", "output", "internal"].includes(tag.scope) || typeof tag.initialValue !== "boolean") {
        throw new Error("Only valid BOOL input, output, or internal tags are supported in this editor.");
      }
      const key = tag.name.toLowerCase();
      if (tagNames.has(key)) throw new Error(`Duplicate internal tag "${tag.name}".`);
      tagNames.add(key);
    }
    const block = project.blocks.find(item => item.id === "OB1_Main");
    if (!block || block.type !== "OB" || !Array.isArray(block.networks)) {
      throw new Error("Project must contain an OB1_Main Ladder block.");
    }
    for (const network of block.networks) {
      if (typeof network.id !== "string" || typeof network.title !== "string" || !Array.isArray(network.instructions)) {
        throw new Error("Invalid network structure.");
      }
      const validateInstructionShape = instruction => {
        if (!instruction || !["contact", "nc", "coil", "set", "reset", "ctu", "ton", "branch"].includes(instruction.type)) {
          throw new Error("Unsupported or malformed ladder instruction.");
        }
        if (instruction.type === "branch") {
          if (!Array.isArray(instruction.branches) || instruction.branches.length < 2) {
            throw new Error("Parallel branches need at least two contact paths.");
          }
          instruction.branches.forEach(path => {
            if (!Array.isArray(path) || path.length === 0) throw new Error("Parallel branch paths cannot be empty.");
            path.forEach(contact => {
              if (!contact || !["contact", "nc"].includes(contact.type) || typeof contact.tag !== "string") {
                throw new Error("Parallel paths may contain only BOOL contacts.");
              }
              validateInstructionShape(contact);
            });
          });
          return;
        }
        if (typeof instruction.tag !== "string") throw new Error("Ladder instructions need a BOOL tag.");
        if (instruction.type === "ctu" && (!Number.isInteger(instruction.preset) || typeof instruction.resetTag !== "string")) {
          throw new Error("CTU instructions need an integer preset and reset tag.");
        }
        if (instruction.type === "ton" && !Number.isInteger(instruction.presetMs)) {
          throw new Error("TON instructions need an integer preset.");
        }
      };
      network.instructions.forEach(validateInstructionShape);
    }
    if (project.version === 1) project.version = PROJECT_VERSION;
  }

  function syncProjectName() {
    const name = state.project.metadata.name;
    $("#projectNameLabel").textContent = name;
    $("#treeProjectName").textContent = name;
  }

  async function newProject() {
    const name = await showAppDialog({
      title: "Create a new project",
      message: "A new local PLC project will replace the open project.",
      value: "Smart Factory Automation",
      inputLabel: "Project name",
      confirmText: "Create"
    });
    if (name === null) return;
    const trimmed = name.trim();
    if (!trimmed) {
      showToast("Project name cannot be empty.", "error");
      return;
    }
    if (state.dirty) {
      const confirmed = await showAppDialog({
        title: "Discard unsaved edits?",
        message: "Your current project has changes that have not been saved.",
        needsInput: false,
        confirmText: "Discard"
      });
      if (!confirmed) return;
    }
    state.project = createProject(trimmed);
    state.undoStack.length = 0;
    state.redoStack.length = 0;
    state.selectedNetworkId = null;
    state.selectedInstructionId = null;
    state.lastCompiled = false;
    syncProjectName();
    setDirty(true);
    renderLadder();
    renderTagSummary();
    renderCrossReferences();
    setMessage("New project created. No factory I/O has been fabricated.");
  }

  function loadSavedProject() {
    try {
      const saved = window.localStorage.getItem(PROJECT_KEY);
      if (!saved) return false;
      const parsed = JSON.parse(saved);
      validateProjectShape(parsed);
      state.project = parsed;
      state.undoStack.length = 0;
      state.redoStack.length = 0;
      state.selectedNetworkId = getMainBlock().networks[0]?.id || null;
      syncProjectName();
      setDirty(false);
      return true;
    } catch (error) {
      setMessage(`Saved project was not loaded and remains preserved in browser storage: ${error.message}`, "error");
      return false;
    }
  }

  async function fetchMachines() {
    const response = await fetch("/api/machines", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Factory API returned HTTP ${response.status}.`);
    const result = await response.json();
    if (!Array.isArray(result) || result.some(machine => typeof machine.tag !== "string")) {
      throw new Error("Factory API returned an unexpected machine inventory.");
    }
    state.machines = result;
    $("#apiStatus").textContent = "CONNECTED";
    $("#apiStatus").style.color = "var(--green)";
    $("#tagCountBadge").textContent = result.length;
    $("#footerTagCount").textContent = result.length;
    $("#inventorySummary").textContent = `${result.length} source equipment records`;
    renderTags();
    renderWatch();
    if (state.zones.length) renderInventoryTree();
    return result;
  }

  function renderTags() {
    const query = ($("#tagSearch")?.value || "").trim().toLowerCase();
    const zone = $("#tagZoneFilter")?.value || "";
    const status = $("#tagStatusFilter")?.value || "";
    const zones = Array.from(new Set(state.machines.map(machine => machine.zone))).sort();
    const zoneSelect = $("#tagZoneFilter");
    if (zoneSelect && zoneSelect.options.length <= 1) {
      zones.forEach(item => {
        const option = document.createElement("option");
        option.value = item;
        option.textContent = item;
        zoneSelect.appendChild(option);
      });
    }
    const filtered = state.machines.filter(machine =>
      (!query || `${machine.tag} ${machine.name} ${machine.zone} ${machine.type}`.toLowerCase().includes(query)) &&
      (!zone || machine.zone === zone) &&
      (!status || machine.status === status)
    );
    const signals = state.project.tags.filter(tag => {
      const machine = state.machines.find(item => item.tag === tag.machineTag);
      const tagZone = tag.zoneId || (machine && machine.zone) || "ZONE-L";
      const tagStatus = machine && machine.status;
      return (!query || `${tag.name} ${tag.comment || ""} ${tag.machineTag || ""} ${tagZone}`.toLowerCase().includes(query)) &&
        (!zone || tagZone === zone) &&
        (!status || tagStatus === status);
    });
    const body = $("#tagTableBody");
    if (!body) return;
    const machineRows = filtered.map(machine => `
      <tr>
        <td class="tag-code">${escapeHtml(machine.tag)}</td>
        <td>${escapeHtml(machine.name)}</td>
        <td class="zone-code">${escapeHtml(machine.zone)}</td>
        <td class="tag-data-na">Equipment record</td>
        <td class="tag-data-na">Not defined</td>
        <td><span class="status-pill ${escapeHtml(machine.status)}"><i></i>${escapeHtml(machine.status)}</span></td>
        <td><span class="source-pill">main.py · INITIAL_MACHINES</span></td>
      </tr>`).join("");
    const signalRows = signals.map(tag => {
      const machine = state.machines.find(item => item.tag === tag.machineTag);
      const direction = tag.scope === "internal" ? "Internal" : tag.scope.toUpperCase();
      const runtimeValues = state.runtimeSnapshot.tag_values || (tag.scope === "input" ? state.runtimeSnapshot.inputs : state.runtimeSnapshot.outputs);
      const value = runtimeValues && Object.prototype.hasOwnProperty.call(runtimeValues, tag.name) ? String(runtimeValues[tag.name]).toUpperCase() : "—";
      const source = tag.source === "machine_status" ? `Digital Twin · ${machine?.name || tag.machineTag}`
        : tag.source === "zone_capacity" ? `Twin product occupancy · ${tag.zoneId}`
          : tag.source === "runtime" ? "Virtual PLC CPU state"
            : tag.source === "product_event" ? "Twin dispatch completion"
            : tag.source === "simulated" ? "Virtual safety input"
              : "Project memory";
      return `<tr>
        <td class="tag-code">${escapeHtml(tag.name)}</td>
        <td>${escapeHtml(machine?.name || tag.comment || "PLC BOOL signal")}</td>
        <td class="zone-code">${escapeHtml(tag.zoneId || (machine && machine.zone) || "ZONE-L")}</td>
        <td>BOOL</td>
        <td>${direction}</td>
        <td>${value}</td>
        <td><span class="source-pill">${escapeHtml(source)}</span></td>
      </tr>`;
    }).join("");
    body.innerHTML = machineRows + signalRows || `<tr><td colspan="7" class="empty-cell">No factory records or PLC signals match these filters.</td></tr>`;
    $("#tagResultCount").textContent = `${filtered.length + signals.length} records · ${state.machines.length} equipment + ${state.project.tags.length} PLC tags`;
    renderTagSummary();
  }

  function renderTagSummary() {
    const inputs = state.project.tags.filter(tag => tag.scope === "input").length;
    const outputs = state.project.tags.filter(tag => tag.scope === "output").length;
    const counts = {
      records: state.machines.length,
      zones: new Set(state.machines.map(machine => machine.zone)).size,
      signals: inputs + outputs,
      internals: state.project.tags.filter(tag => tag.scope === "internal").length
    };
    $("#tagSummaryCards").innerHTML = [
      ["Imported records", counts.records, "from existing factory API"],
      ["Factory zones", counts.zones, "source machine.zone values"],
      ["PLC signals", counts.signals, `${inputs} inputs · ${outputs} outputs`],
      ["Internal BOOLs", counts.internals, "project-scoped memory"]
    ].map(([label, value, note]) => `<div class="summary-card"><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`).join("");
  }

  function renderInventoryTree() {
    const root = $("#inventoryTree");
    const machineTags = new Set(state.machines.map(machine => machine.tag));
    root.innerHTML = "";
    state.zones.forEach(zone => {
      const zoneButton = document.createElement("button");
      zoneButton.type = "button";
      zoneButton.className = "tree-row tree-zone";
      zoneButton.innerHTML = `<span class="tree-indent double"></span><span class="tree-caret">⌄</span><span class="tree-icon amber">▱</span>${escapeHtml(zone.id)} · ${escapeHtml(zone.name)}<span class="tree-count">${(zone.equipment || []).length}</span>`;
      const equipmentList = document.createElement("div");
      equipmentList.className = "tree-children";
      (zone.equipment || []).forEach(tag => {
        const present = machineTags.has(tag);
        const machine = state.machines.find(item => item.tag === tag);
        const equipmentRow = document.createElement(present ? "button" : "div");
        equipmentRow.className = `tree-row tree-equipment${present ? "" : " tree-equipment-muted"}`;
        if (present) {
          equipmentRow.type = "button";
          equipmentRow.dataset.machineTag = tag;
          equipmentRow.title = `Digital Twin machine: ${machine.name} (${tag})`;
          equipmentRow.innerHTML = `<span class="tree-icon ${machine.status === "FAULT" ? "red" : machine.status === "WARNING" ? "amber" : "green"}">●</span><span class="tree-machine-name">${escapeHtml(machine.name)}</span><span class="tree-machine-tag">${escapeHtml(tag)}</span><span class="tree-count">${escapeHtml(machine.status)}</span>`;
          equipmentRow.addEventListener("click", () => {
            switchView("tags");
            $("#tagSearch").value = tag;
            $("#tagZoneFilter").value = "";
            $("#tagStatusFilter").value = "";
            renderTags();
          });
        } else {
          equipmentRow.innerHTML = `<span class="tree-icon">·</span>${escapeHtml(tag)}<span class="tree-count">not a live record</span>`;
          equipmentRow.title = "Declared in the zone equipment list; no machine record exists in INITIAL_MACHINES.";
        }
        equipmentList.appendChild(equipmentRow);
      });
      zoneButton.addEventListener("click", () => {
        equipmentList.classList.toggle("collapsed");
        $(".tree-caret", zoneButton).textContent = equipmentList.classList.contains("collapsed") ? "›" : "⌄";
      });
      root.append(zoneButton, equipmentList);
    });
    $("#tagCountBadgeInventory").textContent = state.machines.length;
  }

  async function fetchFactoryContext() {
    const [zonesResponse, alarmsResponse] = await Promise.all([
      fetch("/api/zones", { headers: { Accept: "application/json" } }),
      fetch("/api/alarms", { headers: { Accept: "application/json" } })
    ]);
    if (!zonesResponse.ok) throw new Error(`Zone API returned HTTP ${zonesResponse.status}.`);
    if (!alarmsResponse.ok) throw new Error(`Alarm API returned HTTP ${alarmsResponse.status}.`);
    const [zonesPayload, alarmsPayload] = await Promise.all([zonesResponse.json(), alarmsResponse.json()]);
    if (!Array.isArray(zonesPayload.zones) || !Array.isArray(alarmsPayload.alarms)) {
      throw new Error("Factory zone/alarm API returned an unexpected response.");
    }
    state.zones = zonesPayload.zones;
    state.alarms = alarmsPayload.alarms;
    renderInventoryTree();
    renderAlarms();
  }

  function renderAlarms() {
    const body = $("#alarmTableBody");
    if (!body) return;
    body.innerHTML = state.alarms.length ? state.alarms.map(alarm => `
      <tr>
        <td class="machine-code">${escapeHtml(alarm.id)}</td>
        <td class="tag-code">${escapeHtml(alarm.tag)}</td>
        <td>${escapeHtml(alarm.severity)}</td>
        <td>${escapeHtml(alarm.alarm)}</td>
        <td>${escapeHtml(alarm.status)}${alarm.acknowledged ? " · ACK" : ""}</td>
      </tr>`).join("") : `<tr><td colspan="5" class="empty-cell">No source alarm records.</td></tr>`;
  }

  function renderCrossReferences() {
    const body = $("#crossRefBody");
    if (!body) return;
    const query = ($("#crossRefSearch")?.value || "").trim().toLowerCase();
    const rows = [];
    for (const tag of state.project.tags) {
      for (const block of state.project.blocks) {
        for (const network of block.networks) {
          for (const instruction of allNetworkInstructions(network.instructions)) {
            if (!instruction.tag) continue;
            if (instruction.tag.toLowerCase() !== tag.name.toLowerCase()) continue;
            rows.push({ tag: tag.name, scope: tag.scope, block: block.name, network: network.title, instruction: instruction.type });
          }
        }
      }
    }
    const filtered = rows.filter(row => `${row.tag} ${row.scope} ${row.block} ${row.network} ${row.instruction}`.toLowerCase().includes(query));
    $("#crossRefCount").textContent = `${filtered.length} reference${filtered.length === 1 ? "" : "s"}`;
    body.innerHTML = filtered.length ? filtered.map(row => `<tr><td class="tag-code">${escapeHtml(row.tag)}</td><td>${escapeHtml(row.scope)}</td><td>${escapeHtml(row.block)}</td><td>${escapeHtml(row.network)}</td><td>${escapeHtml(row.instruction)}</td></tr>`).join("") : `<tr><td colspan="5" class="empty-cell">No project tag references match. Equipment records are not PLC operands.</td></tr>`;
  }

  function allNetworkInstructions(instructions) {
    return instructions.flatMap(instruction => instruction.type === "branch"
      ? [instruction, ...instruction.branches.flat()]
      : [instruction]);
  }

  function renderWatch() {
    const body = $("#watchTableBody");
    if (!body) return;
    const query = ($("#watchSearch")?.value || "").trim().toLowerCase();
    const machines = state.machines.filter(machine => !query || `${machine.tag} ${machine.name} ${machine.zone}`.toLowerCase().includes(query));
    body.innerHTML = machines.length ? machines.map(machine => `
      <tr>
        <td><span class="watch-machine-name">${escapeHtml(machine.name)}</span><small class="watch-machine-tag">${escapeHtml(machine.tag)}</small></td>
        <td><span class="status-pill ${escapeHtml(machine.status)}"><i></i>${escapeHtml(machine.status)}</span></td>
        <td>${formatValue(machine.health, "%")}</td>
        <td>${formatValue(machine.load, "%")}</td>
        <td>${formatValue(machine.temp, " °C")}</td>
        <td>${formatValue(machine.vibration, " mm/s")}</td>
        <td>${formatValue(machine.current, " A")}</td>
      </tr>`).join("") : `<tr><td colspan="7" class="empty-cell">No matching machines.</td></tr>`;
  }

  function formatValue(value, unit) {
    return typeof value === "number" && Number.isFinite(value) ? `${value}${unit}` : "—";
  }

  function setZoom(delta) {
    state.zoom = Math.max(70, Math.min(140, state.zoom + delta));
    $("#zoomValue").textContent = `${state.zoom}%`;
    $("#networkList").style.zoom = String(state.zoom / 100);
  }

  function menuCommands(menu) {
    const views = [["Ladder editor", () => switchView("ladder")], ["PLC tags", () => switchView("tags")], ["Hardware", () => switchView("hardware")], ["Watch tables", () => switchView("watch")], ["Diagnostics", () => switchView("diagnostics")], ["Cross references", () => switchView("crossref")]];
    const actions = {
      Project: [
        ["New project", newProject, "Ctrl+N"],
        ["Open project…", () => $("#projectFileInput").click(), "Ctrl+O"],
        ["Load report-based factory template", restoreFactoryProgramTemplate],
        ["Save", saveProject, "Ctrl+S"],
        ["Save as…", saveProjectAs],
        ["Import project…", () => $("#projectFileInput").click()],
        ["Export project", exportProject]
      ],
      Edit: [["Undo", undo, "Ctrl+Z", !state.undoStack.length], ["Redo", redo, "Ctrl+Y", !state.redoStack.length]],
      View: views.map(([label, action]) => [label, action]),
      Insert: [
        ["Add network", addNetwork],
        ["Normally open contact", () => addInstruction("contact")],
        ["Normally closed contact", () => addInstruction("nc")],
        ["Output coil", () => addInstruction("coil")],
        ["Set latch", () => addInstruction("set")],
        ["Reset latch", () => addInstruction("reset")],
        ["CTU counter", () => addInstruction("ctu")],
        ["TON timer", () => addInstruction("ton")],
        ["Parallel OR branch", () => addInstruction("branch")]
      ],
      Online: [["Start PLC", startPlc], ["Stop PLC", stopPlc], ["Runtime information", () => switchView("runtime")]],
      Debug: [["Single scan", () => switchView("runtime"), "Runtime unavailable", true], ["Watch tables", () => switchView("watch")], ["Diagnostics", () => switchView("diagnostics")]],
      Tools: [["Cross references", () => switchView("crossref")], ["Factory inventory", () => switchView("tags")], ["Integration diagnostics", () => switchView("diagnostics")]],
      Options: [["Restore default panel layout", () => { $("#ladderTasks").classList.remove("hidden"); showToast("Default panel layout restored."); }]],
      Window: [["Close other editor tabs", () => $$(".editor-tab[data-view]").forEach(tab => { if (!["ladder", "tags", "diagnostics"].includes(tab.dataset.view)) tab.remove(); })], ["Runtime information", () => switchView("runtime")]],
      Help: [
        ["PLC Control Manual", () => window.open("/static/PLC_CONTROL_MANUAL.md", "_blank", "noopener")],
        ["Integration status", () => switchView("diagnostics")],
        ["Factory analysis", () => window.open("/factory-analysis", "_blank", "noopener")]
      ]
    };
    return actions[menu] || [];
  }

  function openMenu(menu, anchor) {
    const popup = $("#menuPopup");
    const commands = menuCommands(menu);
    popup.replaceChildren();
    commands.forEach(([label, action, shortcut = "", disabled = false]) => {
      const item = document.createElement("button");
      item.type = "button";
      item.setAttribute("role", "menuitem");
      item.disabled = Boolean(disabled);
      item.innerHTML = `<span>${escapeHtml(label)}</span><span>${escapeHtml(shortcut)}</span>`;
      item.addEventListener("click", () => {
        popup.classList.add("hidden");
        action();
      });
      popup.appendChild(item);
    });
    popup.style.left = `${Math.max(4, anchor.getBoundingClientRect().left)}px`;
    popup.classList.remove("hidden");
  }

  async function loadFactoryProgramTemplate() {
    const response = await fetch("/api/plc/runtime/template", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Factory program template returned HTTP ${response.status}.`);
    const project = await response.json();
    validateProjectShape(project);
    state.project = project;
    state.undoStack.length = 0;
    state.redoStack.length = 0;
    state.selectedNetworkId = getMainBlock().networks[0]?.id || null;
    state.selectedInstructionId = null;
    state.lastCompiled = false;
    syncProjectName();
    setDirty(false);
    renderLadder();
    renderTagSummary();
    renderCrossReferences();
  }

  async function restoreFactoryProgramTemplate() {
    const confirmed = await showAppDialog({
      title: "Load factory Ladder template?",
      message: "The report-based zone program will replace the open project. Export or save any work you want to keep first.",
      needsInput: false,
      confirmText: "Load template"
    });
    if (!confirmed) return;
    try {
      await loadFactoryProgramTemplate();
      setMessage("Report-based factory Ladder template loaded.");
      showToast("Factory Ladder template loaded.");
    } catch (error) {
      setMessage(`Could not load factory Ladder template: ${error.message}`, "error");
      showToast("Factory Ladder template could not be loaded.", "error");
    }
  }

  async function startPlc() {
    if (state.startPending) {
      return;
    }
    state.startPending = true;
    updateRuntimeControls();
    try {
      if (!state.lastCompiled && !await compileProject()) return;
      await runtimeRequest("/api/plc/runtime/start", "POST");
      setMessage("Virtual PLC CPU is running. Pulse System.StartPB in the Ladder to hand production control to the PLC.");
    } catch (error) {
      setMessage(`Could not start PLC: ${error.message}`, "error");
      showToast("PLC start failed.", "error");
    } finally {
      state.startPending = false;
      updateRuntimeControls();
    }
  }

  async function stopPlc() {
    if (state.stopCommandPending) return;
    state.stopCommandPending = true;
    updateRuntimeControls();
    try {
      await runtimeRequest("/api/plc/runtime/stop", "POST");
      setMessage("Virtual PLC stopped. All output coils are off.");
    } catch (error) {
      setMessage(`Could not stop PLC: ${error.message}`, "error");
      showToast("PLC stop failed.", "error");
    } finally {
      state.stopCommandPending = false;
      updateRuntimeControls();
    }
  }

  function bindEvents() {
    $("#themeToggle").addEventListener("click", () => {
      const theme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      window.localStorage.setItem(THEME_KEY, theme);
      applyTheme(theme);
    });
    $("#runtimeInputList").addEventListener("click", async event => {
      const button = event.target.closest("[data-force-action]");
      if (!button) return;
      const tag = button.dataset.forceTag;
      if (!tag || state.inputForcePending.has(tag)) return;
      state.inputForcePending.add(tag);
      updateRuntimeControls();
      try {
        if (button.dataset.forceAction === "release") {
          await runtimeRequest(`/api/plc/runtime/inputs/force/${encodeURIComponent(tag)}`, "DELETE");
          setMessage(`Released force on ${tag}; its mapped source value is active again.`);
        } else {
          const value = button.dataset.forceValue === "true";
          await runtimeRequest("/api/plc/runtime/inputs/force", "POST", { tag, value });
          setMessage(`${tag} forced ${value ? "TRUE" : "FALSE"} in the virtual PLC input image.`);
        }
      } catch (error) {
        setMessage(`Could not modify ${tag}: ${error.message}`, "error");
        showToast(`Input modification failed: ${error.message}`, "error");
      } finally {
        state.inputForcePending.delete(tag);
        updateRuntimeControls();
      }
    });
    $("#releaseAllForcesBtn").addEventListener("click", async () => {
      try {
        await runtimeRequest("/api/plc/runtime/inputs/force", "DELETE");
        setMessage("All virtual input forces released; mapped source values are active again.");
      } catch (error) {
        setMessage(`Could not release input forces: ${error.message}`, "error");
        showToast(`Could not release input forces: ${error.message}`, "error");
      }
    });
    $("#addNetworkBtn").addEventListener("click", addNetwork);
    $("#emptyAddNetworkBtn").addEventListener("click", addNetwork);
    $("#compileBtn").addEventListener("click", compileProject);
    $("#startPlcBtn").addEventListener("click", startPlc);
    $("#stopPlcBtn").addEventListener("click", stopPlc);
    $("#monitorPlcBtn").addEventListener("click", () => switchView("runtime"));
    $("#toolboxRuntimeBtn").addEventListener("click", () => switchView("runtime"));
    $("#saveProjectBtn").addEventListener("click", saveProject);
    $("#saveAsBtn").addEventListener("click", saveProjectAs);
    $("#exportProjectBtn").addEventListener("click", exportProject);
    $("#newProjectBtn").addEventListener("click", newProject);
    $("#undoBtn").addEventListener("click", undo);
    $("#redoBtn").addEventListener("click", redo);
    $("#openProjectBtn").addEventListener("click", () => $("#projectFileInput").click());
    $("#projectFileInput").addEventListener("change", event => {
      const file = event.target.files?.[0];
      if (file) importProjectFile(file);
      event.target.value = "";
    });
    $("#zoomInBtn").addEventListener("click", () => setZoom(10));
    $("#zoomOutBtn").addEventListener("click", () => setZoom(-10));
    $("#openDiagnosticsBtn").addEventListener("click", () => switchView("runtime"));
    $("#viewTagGapsBtn").addEventListener("click", () => switchView("diagnostics"));
    $("#tagSearch").addEventListener("input", renderTags);
    $("#tagZoneFilter").addEventListener("change", renderTags);
    $("#tagStatusFilter").addEventListener("change", renderTags);
    $("#watchSearch").addEventListener("input", renderWatch);
    $("#crossRefSearch").addEventListener("input", renderCrossReferences);
    $("#treeSearch").addEventListener("input", event => {
      const query = event.target.value.trim().toLowerCase();
      $$(".tree-row").forEach(row => row.classList.toggle("hidden-tree-row", query && !row.textContent.toLowerCase().includes(query)));
      $$(".tree-root").forEach(row => row.classList.toggle("hidden-tree-row", query && !row.textContent.toLowerCase().includes(query)));
      $$(".hidden-tree-row").forEach(row => row.style.display = "none");
      $$(".tree-row:not(.hidden-tree-row), .tree-root:not(.hidden-tree-row)").forEach(row => row.style.display = "");
    });
    $$(".tree-expand").forEach(row => row.addEventListener("click", () => {
      const childGroup = $(`#${row.dataset.target}`);
      if (!childGroup) return;
      childGroup.classList.toggle("collapsed");
      $(".tree-caret", row).textContent = childGroup.classList.contains("collapsed") ? "›" : "⌄";
    }));
    $$(".tree-row[data-view]").forEach(row => row.addEventListener("click", () => switchView(row.dataset.view)));
    $$(".editor-tab").forEach(tab => tab.addEventListener("click", event => {
      if (event.target.closest(".tab-close")) {
        closeEditorTab(tab.dataset.view);
        return;
      }
      switchView(tab.dataset.view);
    }));
    $$(".catalog-item[data-instruction]").forEach(item => item.addEventListener("click", () => {
      const type = item.dataset.instruction === "nc" ? "nc" : item.dataset.instruction;
      addInstruction(type);
    }));
    $$(".task-instruction").forEach(item => item.addEventListener("click", () => addInstruction(item.dataset.instruction)));
    $$(".menubar button").forEach(button => button.addEventListener("click", event => {
      event.stopPropagation();
      if ($("#menuPopup").classList.contains("hidden")) openMenu(button.dataset.menu, button);
      else if ($("#menuPopup").dataset.activeMenu === button.dataset.menu) $("#menuPopup").classList.add("hidden");
      else openMenu(button.dataset.menu, button);
      $("#menuPopup").dataset.activeMenu = button.dataset.menu;
    }));
    document.addEventListener("click", event => {
      if (!event.target.closest(".menu-popup") && !event.target.closest(".menubar")) $("#menuPopup").classList.add("hidden");
    });
    $$(".bottom-tabs button").forEach(button => button.addEventListener("click", () => {
      $$(".bottom-tabs button").forEach(item => item.classList.toggle("active", item === button));
      const target = button.dataset.bottom;
      const messages = {
        properties: state.selectedInstructionId ? "Instruction properties are shown below the Ladder canvas." : "Select a ladder object to inspect its properties.",
        info: "Project format: versioned JSON. Changes are saved locally in this browser.",
        diagnostics: "Virtual I/O uses machine RUNNING state and product occupancy feedback from the Digital Twin.",
        compile: state.lastCompiled ? "The server compiled the current OB1_Main Ladder program." : "Compile the program to generate an executable scan image.",
        messages: "Messages show project validation and factory API status.",
        events: `${state.alarms.length} source factory alarms are monitored; PLC scan state is available in Runtime Information.`
      };
      if (target === "diagnostics") switchView("diagnostics");
      setMessage(messages[target] || messages.messages);
    }));
    $(".toolbox-search input").addEventListener("input", event => {
      const query = event.target.value.trim().toLowerCase();
      $$(".toolbox-grid .task-instruction").forEach(button => {
        button.hidden = query && !button.textContent.toLowerCase().includes(query);
      });
    });
    document.addEventListener("keydown", event => {
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveProject();
      } else if (event.key.toLowerCase() === "z") {
        event.preventDefault();
        undo();
      } else if (event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      } else if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        newProject();
      } else if (event.key === "Enter") {
        event.preventDefault();
        compileProject();
      }
    });
    window.addEventListener("beforeunload", event => {
      if (state.dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    });
  }

  async function initialize() {
    applyTheme(window.localStorage.getItem(THEME_KEY));
    bindEvents();
    const savedProjectLoaded = loadSavedProject();
    if (!savedProjectLoaded || getMainBlock().networks.length === 0) {
      try {
        await loadFactoryProgramTemplate();
      } catch (error) {
        setMessage(`Could not load the factory Ladder template: ${error.message}`, "error");
      }
    }
    syncProjectName();
    renderLadder();
    setZoom(0);
    renderTagSummary();
    updateRuntimeControls();
    if (!getMainBlock().networks.length) setMessage("Factory inventory and Ladder program will load from the existing API.");
    try {
      await Promise.all([fetchMachines(), fetchFactoryContext()]);
      renderInventoryTree();
      renderLadder();
      await runtimeRequest("/api/plc/runtime");
      setMessage(`Factory Ladder project loaded: ${getMainBlock().networks.length} networks, ${state.machines.length} equipment records.`);
      state.refreshTimer = window.setInterval(async () => {
        try {
          await fetchMachines();
          if (state.activeView === "watch") renderWatch();
        } catch (error) {
          $("#apiStatus").textContent = "STALE";
          $("#apiStatus").style.color = "var(--amber)";
          setMessage(`Factory API refresh failed: ${error.message}`, "error");
        }
      }, 2000);
      state.runtimeTimer = window.setInterval(async () => {
        if (state.runtimePollInFlight) return;
        state.runtimePollInFlight = true;
        try {
          await runtimeRequest("/api/plc/runtime");
        } catch (error) {
          $("#runtimeStateText").textContent = "RUNTIME OFFLINE";
          $("#runtimeStateText").style.color = "var(--red)";
          setMessage(`PLC runtime connection failed: ${error.message}`, "error");
        } finally {
          state.runtimePollInFlight = false;
        }
      }, 200);
    } catch (error) {
      $("#apiStatus").textContent = "OFFLINE";
      $("#apiStatus").style.color = "var(--red)";
      $("#inventorySummary").textContent = "Factory API unavailable";
      $("#tagTableBody").innerHTML = `<tr><td colspan="7" class="empty-cell">${escapeHtml(error.message)}</td></tr>`;
      $("#watchTableBody").innerHTML = `<tr><td colspan="7" class="empty-cell">${escapeHtml(error.message)}</td></tr>`;
      setMessage(`Could not load factory inventory: ${error.message}`, "error");
    }
  }

  initialize();
})();
