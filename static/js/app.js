/**
 * SMART FACTORY INDUSTRIAL DIGITAL TWIN - APPLICATION CONTROLLER
 * 1. Overview Page: Isolated 3D Preview of the Searched Machine + live telemetry.
 * 2. Digital Twin Tab: Full Plant 3D Model with clickable tags showing statistics in-situ.
 */

class SmartFactoryApp {
  constructor() {
    this.currentView = 'overview';
    this.currentUser = { id: 'EMP-1024', role: 'Engineer', name: 'Marcus Vance' };
    this.machines = [];
    this.alarms = [];
    this.selectedMachine = null;
    this.selectedModalMachine = null;
    this.currentSearchedTag = 'MTR-003';
    this.selectedDigitalTwinTag = 'MTR-003';
    this.currentModalTimeframe = '24H';
    this.currentModalMetric = 'vibration';
    this.currentHistoryFilter = 'ALL';
    this.scadaSimulatedOffline = false;
    this.plcRuntime = { mode: 'STOPPED', machine_states: {} };
    this.plcRuntimePollInFlight = false;
    this.plcRuntimeErrorLogged = false;
    this.maintenanceScheduleSnapshot = null;
    this.maintenanceScheduleSnapshotAt = Date.now();
    this.maintenanceSchedulesPollInFlight = false;
    this.chartsManager = new window.FactoryChartsManager();

    this.initClock();
    this.initAppTheme();
    document.getElementById('maintenanceScheduleList')?.addEventListener('click', event => {
      const button = event.target.closest('[data-maint-action]');
      if (!button) return;
      this.runMaintenanceScheduleAction(
        button.dataset.scheduleId,
        button.dataset.maintAction,
        button.dataset.overrideEnabled === 'true'
      );
    });
    this.loadMaintenanceSchedules();
    window.setInterval(() => {
      if (this.currentView === 'maintenance') this.loadMaintenanceSchedules();
    }, 5000);
    window.setInterval(() => this.renderMaintenanceSchedules(), 1000);
    this.refreshPlcRuntimeStatus();
    this.plcRuntimePollTimer = window.setInterval(() => this.refreshPlcRuntimeStatus(), 250);
    this.fetchInitialData();
    this.setupGlobalSearch();
    this.setupKeyboardShortcuts();
  }

  // 3. REAL-TIME CLOCK
  initClock() {
    const updateTime = () => {
      const now = new Date();
      const timeStr = now.toTimeString().split(' ')[0];
      const clockEl = document.getElementById('headerClock');
      if (clockEl) clockEl.textContent = timeStr;
    };
    updateTime();
    setInterval(updateTime, 1000);
  }

  // 21-24. THEME INITIALIZATION
  initAppTheme() {
    const savedTheme = localStorage.getItem('twin_theme_v2') || 'light';
    setAppTheme(savedTheme);
  }

  // FETCH INITIAL REST DATA
  async fetchInitialData() {
    try {
      const [overviewRes, machinesRes, alarmsRes] = await Promise.all([
        fetch('/api/factory/overview').then(r => r.json()),
        fetch('/api/machines').then(r => r.json()),
        fetch('/api/alarms').then(r => r.json())
      ]);

      this.machines = machinesRes;
      this.alarms = alarmsRes.alarms;
      window.INITIAL_MACHINES = machinesRes;

      this.renderOverview(overviewRes);
      this.renderProductionFlow(overviewRes.production_flow);
      this.renderMachinesGrid(this.machines);
      this.renderAlarms(alarmsRes);
      this.loadMaintenanceData();
      this.loadPredictiveData();
      this.loadAnalyticsData();
      this.loadReportsData();
      this.loadAdminData();

      // Initialize 3D engines
      this.init3DTwins();

      // Connect Live Telemetry WebSocket
      this.connectWebSocket();
    } catch (e) {
      console.warn('Initial data load warning:', e);
    }
  }

  async refreshPlcRuntimeStatus() {
    if (this.plcRuntimePollInFlight) return;
    this.plcRuntimePollInFlight = true;
    try {
      const response = await fetch('/api/plc/runtime');
      if (!response.ok) throw new Error(`PLC runtime returned HTTP ${response.status}.`);
      this.plcRuntime = await response.json();
      this.plcRuntimeErrorLogged = false;
    } catch (error) {
      this.plcRuntime = { ...this.plcRuntime, mode: 'UNAVAILABLE', machine_states: {} };
      if (!this.plcRuntimeErrorLogged) {
        console.error('Dashboard PLC status synchronization failed:', error);
        this.plcRuntimeErrorLogged = true;
      }
    } finally {
      this.plcRuntimePollInFlight = false;
    }
    this.updatePlcRuntimeDisplay();
  }

  updatePlcRuntimeDisplay() {
    const mode = this.plcRuntime.mode || 'UNAVAILABLE';
    const running = mode === 'RUNNING';
    const statusPill = document.getElementById('plcHeaderStatus');
    const statusText = document.getElementById('plcHeaderStatusText');
    const statusDot = document.getElementById('plcHeaderStatusDot');
    if (statusPill) statusPill.classList.toggle('plc-running', running);
    if (statusText) statusText.textContent = mode === 'UNAVAILABLE' ? 'PLC OFFLINE' : running ? 'PLC RUNNING' : 'PLC STOPPED';
    if (statusDot) {
      statusDot.className = `indicator-dot ${running ? 'green' : mode === 'UNAVAILABLE' ? 'red' : 'grey'}`;
    }
    const machineStates = this.plcRuntime.machine_states || {};
    const mappedCount = Object.keys(machineStates).length;
    const runningCount = Object.values(machineStates).filter(Boolean).length;
    const runningCountEl = document.getElementById('cntPlcRunning');
    if (runningCountEl) runningCountEl.textContent = `${runningCount} / ${mappedCount}`;
    const runningDot = document.getElementById('plcRunningDot');
    if (runningDot) runningDot.className = `status-dot-indicator ${runningCount ? 'green' : 'grey'}`;
    this.updatePlcMachineBadges();
    const twin = window.factoryTwin;
    if (twin && typeof twin.updatePlcMachineIndicators === 'function') {
      const dashboardRevision = Number(this.plcRuntime.state_revision);
      const twinRevision = Number(twin.plcRuntime?.state_revision);
      if (Number.isFinite(dashboardRevision)
        && (!Number.isFinite(twinRevision) || dashboardRevision >= twinRevision)) {
        twin.plcRuntime = this.plcRuntime;
      }
      twin.updatePlcMachineIndicators(twin.plcRuntime);
    }
  }

  updatePlcMachineBadges() {
    const states = this.plcRuntime.machine_states || {};
    document.querySelectorAll('[data-plc-machine-state]').forEach(badge => {
      this.updatePlcMachineBadge(badge, badge.dataset.plcMachineState, states);
    });
    const previewBadge = document.getElementById('previewPlcStatusBadge');
    if (previewBadge) this.updatePlcMachineBadge(previewBadge, this.currentSearchedTag, states);
    const twinBadge = document.getElementById('hudPlcStatusBadge');
    if (twinBadge) this.updatePlcMachineBadge(twinBadge, this.selectedDigitalTwinTag, states);
  }

  updatePlcMachineBadge(badge, tag, states = this.plcRuntime.machine_states || {}) {
    if (!badge) return;
    const mapped = Object.prototype.hasOwnProperty.call(states, tag);
    const running = mapped && this.plcRuntime.mode === 'RUNNING' && Boolean(states[tag]);
    const unavailable = this.plcRuntime.mode === 'UNAVAILABLE';
    const label = unavailable ? 'PLC OFFLINE' : !mapped ? 'PLC NOT MAPPED' : running ? 'PLC RUNNING' : 'PLC STOPPED';
    badge.className = `plc-machine-state ${unavailable ? 'unavailable' : running ? 'running' : mapped ? 'stopped' : 'unmapped'}`;
    badge.textContent = label;
    const machineName = this.machines.find(machine => machine.tag === tag)?.name;
    badge.title = `Virtual PLC state for ${machineName || tag || 'this machine'}${tag ? ` (${tag})` : ''}`;
  }

  // 3D ENGINES INITIALIZATION
  init3DTwins() {
    // 1. Isolated 3D Preview of Searched Machine on Overview
    if (window.MachinePreview3D && document.getElementById('searchedMachineCanvas')) {
      window.searchedMachinePreview = new window.MachinePreview3D('searchedMachineCanvas');
      this.updateOverviewSearchedMachine(this.currentSearchedTag);
    }

    // 2. Dedicated Full 3D Plant in Digital Twin tab
    if (window.FactoryDigitalTwin && document.getElementById('twinCanvasDedicated')) {
      window.factoryTwin = new window.FactoryDigitalTwin('twinCanvasDedicated', 'fullscreenFloatingTags');
      const savedTheme = localStorage.getItem('twin_theme_v2') || 'light';
      window.factoryTwin.setTheme(savedTheme);
    }
  }

  // UPDATE SEARCHED MACHINE ON OVERVIEW (ISOLATED 3D PREVIEW & LIVE STATS)
  updateOverviewSearchedMachine(tagOrMachine) {
    let m = typeof tagOrMachine === 'string' 
      ? this.machines.find(x => x.tag.toUpperCase() === tagOrMachine.toUpperCase())
      : tagOrMachine;

    if (!m && this.machines.length > 0) m = this.machines[0];
    if (!m) return;

    this.currentSearchedTag = m.tag;

    // Update 3D Canvas with isolated machine
    if (window.searchedMachinePreview) {
      window.searchedMachinePreview.setMachine(m);
    }

    // Update Header Pill & Type
    const tagPill = document.getElementById('overviewSearchedTag');
    if (tagPill) tagPill.textContent = m.tag;
    const viewTitleEl = document.getElementById('overview3DViewTitle');
    if (viewTitleEl) viewTitleEl.textContent = `${m.tag} 3D VIEW`;
    const typeLbl = document.getElementById('previewMachineTypeLabel');
    if (typeLbl) typeLbl.textContent = `${m.name} (${m.type} • 3D View)`;

    // Update Machine Metadata
    const nameEl = document.getElementById('previewMachineName');
    if (nameEl) nameEl.textContent = m.name;
    const metaEl = document.getElementById('previewMachineMeta');
    if (metaEl) metaEl.textContent = `Zone: ${m.zone} • ${m.manufacturer || 'Industrial Core'} • ${m.model || m.type}`;

    // Status Badge
    const statusBadge = document.getElementById('previewStatusBadge');
    if (statusBadge) {
      statusBadge.className = `slide-status-pill ${m.status === 'RUNNING' ? 'green' : m.status === 'WARNING' ? 'yellow' : m.status === 'FAULT' ? 'red' : 'grey'}`;
      statusBadge.textContent = `● ${m.status}`;
    }
    this.updatePlcMachineBadge(document.getElementById('previewPlcStatusBadge'), m.tag);

    // Health Score
    const healthVal = document.getElementById('previewHealthScore');
    if (healthVal) {
      healthVal.textContent = `${m.health}%`;
      healthVal.className = `sm-health-val ${m.health >= 85 ? 'text-green' : m.health >= 70 ? 'text-cyan' : m.health >= 50 ? 'text-amber' : 'text-red'}`;
    }
    const healthBar = document.getElementById('previewHealthBar');
    if (healthBar) {
      healthBar.style.width = `${m.health}%`;
      healthBar.style.background = m.health >= 85 ? '#10b981' : m.health >= 70 ? '#0ea5e9' : m.health >= 50 ? '#f59e0b' : '#ef4444';
    }

    // Live Sensor Readings
    const tempEl = document.getElementById('previewTemp');
    if (tempEl) tempEl.textContent = `${m.temp} °C`;
    const vibEl = document.getElementById('previewVib');
    if (vibEl) {
      vibEl.textContent = `${m.vibration} mm/s`;
      vibEl.className = `val ${m.vibration > 4.5 ? 'text-red' : 'text-cyan'}`;
    }
    const currEl = document.getElementById('previewCurrent');
    if (currEl) currEl.textContent = `${m.current} A`;
    const loadEl = document.getElementById('previewLoad');
    if (loadEl) loadEl.textContent = `${m.load}%`;
    const hoursEl = document.getElementById('previewHours');
    if (hoursEl) hoursEl.textContent = `${m.operating_hours.toLocaleString()} h`;
    const powerEl = document.getElementById('previewPower');
    if (powerEl) powerEl.textContent = `${m.energy_kw || 24.3} kW`;

    // Action Recommendation
    const actionEl = document.getElementById('previewActionText');
    if (actionEl) actionEl.textContent = m.recommended_action || "Standard operations within nominal range.";
  }

  // WEBSOCKET TELEMETRY STREAMING
  connectWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/telemetry`;

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        console.log('Industrial SCADA WebSocket connected');
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'TELEMETRY_UPDATE' && !this.scadaSimulatedOffline) {
            this.handleTelemetryUpdate(data);
          }
        } catch (err) {
          console.error('WS parse error:', err);
        }
      };

      this.ws.onclose = () => {
        setTimeout(() => this.connectWebSocket(), 3000);
      };
    } catch (e) {
      console.warn('WebSocket init exception:', e);
    }
  }

  handleTelemetryUpdate(payload) {
    if (payload.kpis) {
      const p = document.getElementById('kpiProd');
      if (p) p.textContent = payload.kpis.production.toLocaleString();
      const eff = document.getElementById('kpiEff');
      if (eff) eff.textContent = `${payload.kpis.efficiency}%`;
      const oee = document.getElementById('kpiOEE');
      if (oee) oee.textContent = `${payload.kpis.oee}%`;
      const en = document.getElementById('kpiEnergy');
      if (en) en.textContent = payload.kpis.energy;
    }

    if (payload.status_summary) {
      const cr = document.getElementById('cntRunning');
      if (cr) cr.textContent = payload.status_summary.running;
      const cw = document.getElementById('cntWarning');
      if (cw) cw.textContent = payload.status_summary.warning;
      const cf = document.getElementById('cntFault');
      if (cf) cf.textContent = payload.status_summary.fault;
      const co = document.getElementById('cntOffline');
      if (co) co.textContent = payload.status_summary.offline;
    }

    if (payload.machines) {
      payload.machines.forEach(liveM => {
        const local = this.machines.find(m => m.tag === liveM.tag);
        if (local) {
          local.load = liveM.load;
          local.temp = liveM.temp;
          local.vibration = liveM.vibration;
          local.current = liveM.current;

          // If this machine is the currently searched machine on Overview, refresh its live numbers
          if (this.currentSearchedTag === liveM.tag) {
            const elLoad = document.getElementById('previewLoad');
            if (elLoad) elLoad.textContent = `${liveM.load}%`;
            const elTemp = document.getElementById('previewTemp');
            if (elTemp) elTemp.textContent = `${liveM.temp} °C`;
            const elVib = document.getElementById('previewVib');
            if (elVib) elVib.textContent = `${liveM.vibration} mm/s`;
            const elCurr = document.getElementById('previewCurrent');
            if (elCurr) elCurr.textContent = `${liveM.current} A`;
          }

          // If this machine is open in Digital Twin HUD, update its readings
          if (this.selectedDigitalTwinTag === liveM.tag) {
            const hLoad = document.getElementById('hudLoad');
            if (hLoad) hLoad.textContent = `${liveM.load}%`;
            const hTemp = document.getElementById('hudTemp');
            if (hTemp) hTemp.textContent = `${liveM.temp} °C`;
            const hVib = document.getElementById('hudVib');
            if (hVib) hVib.textContent = `${liveM.vibration} mm/s`;
            const hCurr = document.getElementById('hudCurrent');
            if (hCurr) hCurr.textContent = `${liveM.current} A`;
          }
        }
      });
    }
  }

  // 4. RENDER OVERVIEW DATA
  renderOverview(data) {
    if (data.kpis) {
      document.getElementById('kpiProd').textContent = data.kpis.production.value;
      document.getElementById('kpiEff').textContent = data.kpis.efficiency.value;
      document.getElementById('kpiOEE').textContent = data.kpis.oee.value;
      document.getElementById('kpiEnergy').textContent = data.kpis.energy.value;
      document.getElementById('kpiDowntime').textContent = data.kpis.downtime.value;
      document.getElementById('kpiRejects').textContent = data.kpis.rejects.value;
    }
  }

  // 7. RENDER FACTORY PRODUCTION FLOW STRIP
  renderProductionFlow(flowList) {
    const container = document.getElementById('productionFlowStrip');
    if (!container || !flowList) return;

    let html = '';
    flowList.forEach((stage, idx) => {
      const dotColor = stage.status === 'RUNNING' ? 'green' : stage.status === 'WARNING' ? 'yellow' : stage.status === 'FAULT' ? 'red' : 'grey';
      html += `
        <div class="flow-node-card" onclick="window.factoryApp.handleFlowNodeClick('${stage.tag}')">
          <div class="flow-node-top">
            <span class="flow-node-stage">${stage.stage}</span>
            <span class="flow-status-dot ${dotColor}">●</span>
          </div>
          <div class="flow-node-name">${stage.name}</div>
          <div class="flow-node-stats">
            <span>${stage.count.toLocaleString()} u</span>
            <span>${stage.load}%</span>
          </div>
        </div>
      `;
      if (idx < flowList.length - 1) {
        html += `<span class="flow-arrow-separator">➔</span>`;
      }
    });

    container.innerHTML = html;
  }

  handleFlowNodeClick(tag) {
    if (this.currentView === 'overview') {
      // Updates the searched machine preview on Overview
      this.updateOverviewSearchedMachine(tag);
    } else {
      // Focus in Digital Twin tab and show stats
      this.focusMachineByTag(tag);
    }
  }

  // 6. GLOBAL SEARCH ENGINE
  setupGlobalSearch() {
    const input = document.getElementById('globalSearchInput');
    const overlay = document.getElementById('searchResultsOverlay');
    const countEl = document.getElementById('searchResultsCount');
    const container = document.getElementById('searchResultsContainer');
    const clearBtn = document.getElementById('searchClearBtn');

    if (!input) return;

    input.addEventListener('input', () => {
      const query = input.value.trim().toLowerCase();
      if (!query) {
        overlay.classList.add('hidden');
        clearBtn.classList.add('hidden');
        return;
      }

      clearBtn.classList.remove('hidden');

      const matches = this.machines.filter(m => 
        m.tag.toLowerCase().includes(query) ||
        m.name.toLowerCase().includes(query) ||
        m.type.toLowerCase().includes(query) ||
        m.operator.toLowerCase().includes(query) ||
        m.zone.toLowerCase().includes(query)
      );

      countEl.textContent = `Found ${matches.length} matches`;

      if (matches.length === 0) {
        container.innerHTML = `<div style="grid-column: 1/-1; padding: 20px; text-align: center; color: var(--text-dim); font-family: var(--font-mono);">No machines or assets matching "${query}"</div>`;
      } else {
        container.innerHTML = matches.map(m => {
          const statusDot = m.status === 'RUNNING' ? 'green' : m.status === 'WARNING' ? 'yellow' : m.status === 'FAULT' ? 'red' : 'grey';
          return `
            <div class="search-card">
              <div class="search-card-top">
                <div>
                  <div class="search-card-tag">${m.tag}</div>
                  <div class="search-card-name">${m.name}</div>
                </div>
                <span class="status-dot-indicator ${statusDot}">●</span>
              </div>
              <div class="search-card-meta">
                <span>Health: ${m.health}%</span>
                <span>Risk: <strong style="color: ${m.risk === 'HIGH' || m.risk === 'CRITICAL' ? 'var(--status-fault)' : 'var(--status-running)'}">${m.risk}</strong></span>
              </div>
              <button class="btn-search-view" onclick="window.factoryApp.focusMachineFromSearch('${m.tag}')">
                [ INSPECT 3D MACHINE ]
              </button>
            </div>
          `;
        }).join('');
      }

      overlay.classList.remove('hidden');
    });
  }

  focusMachineFromSearch(tag) {
    document.getElementById('searchResultsOverlay').classList.add('hidden');
    if (this.currentView === 'overview') {
      this.updateOverviewSearchedMachine(tag);
    } else {
      this.focusMachineByTag(tag);
    }
  }

  focusMachineByTag(tag) {
    if (this.currentView !== 'digital-twin') {
      this.switchView('digital-twin');
    }
    setTimeout(() => {
      if (window.factoryTwin) {
        window.factoryTwin.selectMachine(tag);
      }
    }, 100);
  }

  // 15, 16, 17. OPEN FULL MACHINE DETAIL MODAL
  async openMachineModal(tag) {
    try {
      const res = await fetch(`/api/machines/${tag}`).then(r => r.json());
      const m = res.machine;
      this.selectedModalMachine = m;
      this.selectedModalHistory = res.history;

      document.getElementById('modalTag').textContent = m.tag;
      document.getElementById('modalName').textContent = m.name;
      document.getElementById('modalHealth').textContent = `${m.health}%`;
      document.getElementById('modalRisk').textContent = m.risk;

      const badge = document.getElementById('modalStatusBadge');
      badge.className = `modal-badge ${m.status === 'RUNNING' ? 'green' : m.status === 'WARNING' ? 'yellow' : m.status === 'FAULT' ? 'red' : 'grey'}`;
      badge.textContent = `● ${m.status}`;

      document.getElementById('specTag').textContent = m.tag;
      document.getElementById('specType').textContent = m.type;
      document.getElementById('specZone').textContent = m.zone;
      document.getElementById('specLoc').textContent = `Station Bay - ${m.zone.slice(0, 3)}`;
      document.getElementById('specMfg').textContent = m.manufacturer || 'Industrial Core';
      document.getElementById('specModel').textContent = m.model || 'Standard';
      document.getElementById('specInstall').textContent = m.install_date || '2022-01-01';
      document.getElementById('specOperator').textContent = m.operator;

      document.getElementById('specTemp').textContent = `${m.temp}°C`;
      document.getElementById('specVib').textContent = `${m.vibration} mm/s`;
      document.getElementById('specCurrent').textContent = `${m.current} A`;
      document.getElementById('specVoltage').textContent = `${m.voltage} V`;
      document.getElementById('specRpm').textContent = `${m.rpm.toLocaleString()} RPM`;
      document.getElementById('specLoad').textContent = `${m.load}%`;
      document.getElementById('specCycle').textContent = `${m.cycle_time} sec`;
      document.getElementById('specHours').textContent = `${m.operating_hours.toLocaleString()} h`;

      this.loadModalPerformanceChart(tag, this.currentModalTimeframe, this.currentModalMetric);
      this.renderHistoryTimeline(this.selectedModalHistory, this.currentHistoryFilter);

      document.getElementById('machineDetailModal').classList.remove('hidden');
    } catch (e) {
      console.error('Error opening machine modal:', e);
    }
  }

  async loadModalPerformanceChart(tag, timeframe, metric) {
    try {
      const hist = await fetch(`/api/machines/${tag}/telemetry_history?timeframe=${timeframe}`).then(r => r.json());
      this.chartsManager.updateMachineModalChart('modalPerformanceChart', hist, metric);
    } catch (e) {
      console.warn('Chart history load warning:', e);
    }
  }

  changeMachineTimeframe(tf) {
    this.currentModalTimeframe = tf;
    document.querySelectorAll('.btn-timeframe').forEach(b => {
      b.classList.toggle('active', b.dataset.tf === tf);
    });
    if (this.selectedModalMachine) {
      this.loadModalPerformanceChart(this.selectedModalMachine.tag, tf, this.currentModalMetric);
    }
  }

  switchPerformanceMetric(metric) {
    this.currentModalMetric = metric;
    document.querySelectorAll('.btn-metric-tab').forEach(b => {
      b.classList.toggle('active', b.dataset.metric === metric);
    });

    const warnEl = document.getElementById('threshWarnVal');
    const critEl = document.getElementById('threshCritVal');
    const threshMap = {
      'vibration': { warn: '4.5 mm/s', crit: '7.2 mm/s' },
      'temperature': { warn: '55.0 °C', crit: '70.0 °C' },
      'current': { warn: '25.0 A', crit: '32.0 A' },
      'load': { warn: '85.0 %', crit: '95.0 %' },
      'energy': { warn: '45.0 kW', crit: '60.0 kW' },
      'production': { warn: '8,500 u (Min)', crit: '10,000 u (Shift Target)' }
    };
    if (threshMap[metric] && warnEl && critEl) {
      warnEl.textContent = threshMap[metric].warn;
      critEl.textContent = threshMap[metric].crit;
    }

    if (this.selectedModalMachine) {
      this.loadModalPerformanceChart(this.selectedModalMachine.tag, this.currentModalTimeframe, metric);
    }
  }

  renderHistoryTimeline(historyList, filter) {
    const container = document.getElementById('historyTimelineContainer');
    if (!container || !historyList) return;

    let items = historyList;
    if (filter && filter !== 'ALL') {
      items = items.filter(h => h.type.toLowerCase().includes(filter.toLowerCase()));
    }

    if (items.length === 0) {
      container.innerHTML = `<div style="color: var(--text-dim); font-size: 11px;">No logs matching filter "${filter}".</div>`;
      return;
    }

    container.innerHTML = items.map(h => `
      <div class="timeline-item">
        <div class="timeline-date-type">
          <span class="timeline-date">${h.date}</span>
          <span class="timeline-type">• ${h.type}</span>
        </div>
        <div class="timeline-desc">${h.desc}</div>
        <div class="timeline-operator">Logged by: ${h.operator}</div>
      </div>
    `).join('');
  }

  filterHistoryTimeline(filter) {
    this.currentHistoryFilter = filter;
    document.querySelectorAll('.btn-hist-filter').forEach(b => {
      b.classList.toggle('active', b.dataset.filter === filter);
    });
    this.renderHistoryTimeline(this.selectedModalHistory, filter);
  }

  closeMachineModal() {
    document.getElementById('machineDetailModal').classList.add('hidden');
  }

  // IN-SITU MACHINE STATISTICS HUD INSIDE DIGITAL TWIN
  showDigitalTwinMachineStats(tag) {
    this.selectedDigitalTwinTag = tag;
    const m = this.machines.find(x => x.tag.toUpperCase() === tag.toUpperCase());
    if (!m) return;

    // Highlight chip in quick bar
    document.querySelectorAll('.twin-tag-chip').forEach(chip => {
      chip.classList.toggle('active', chip.dataset.tag === m.tag);
    });

    // Close zone overlay if open
    const zoneOverlay = document.getElementById('twinZoneDetailOverlay');
    if (zoneOverlay) zoneOverlay.classList.add('hidden');

    const overlay = document.getElementById('twinMachineStatsOverlay');
    if (!overlay) return;

    // Populate machine stats
    const tagEl = document.getElementById('hudTag');
    if (tagEl) tagEl.textContent = m.tag;
    const badge = document.getElementById('hudStatusBadge');
    if (badge) {
      badge.className = `slide-status-pill ${m.status === 'RUNNING' ? 'green' : m.status === 'WARNING' ? 'yellow' : m.status === 'FAULT' ? 'red' : 'grey'}`;
      badge.textContent = `● ${m.status}`;
    }
    this.updatePlcMachineBadge(document.getElementById('hudPlcStatusBadge'), m.tag);
    const zoneEl = document.getElementById('hudZone');
    if (zoneEl) zoneEl.textContent = m.zone;

    const nameEl = document.getElementById('hudMachineName');
    if (nameEl) nameEl.textContent = m.name;
    const subSpecEl = document.getElementById('hudSubSpec');
    if (subSpecEl) subSpecEl.textContent = `${m.manufacturer || 'Industrial Core'} • ${m.model || m.type} • Installed ${m.install_date || '2023-01-01'}`;

    const healthEl = document.getElementById('hudHealth');
    if (healthEl) healthEl.textContent = `${m.health}%`;
    const hBar = document.getElementById('hudHealthBar');
    if (hBar) {
      hBar.style.width = `${m.health}%`;
      hBar.style.background = m.health >= 85 ? '#10b981' : m.health >= 70 ? '#0ea5e9' : m.health >= 50 ? '#f59e0b' : '#ef4444';
    }

    const tEl = document.getElementById('hudTemp');
    if (tEl) tEl.textContent = `${m.temp} °C`;
    const vEl = document.getElementById('hudVib');
    if (vEl) {
      vEl.textContent = `${m.vibration} mm/s`;
      vEl.className = `val ${m.vibration > 4.5 ? 'text-red' : 'text-cyan'}`;
    }
    const cEl = document.getElementById('hudCurrent');
    if (cEl) cEl.textContent = `${m.current} A`;
    const voltEl = document.getElementById('hudVoltage');
    if (voltEl) voltEl.textContent = `${m.voltage} V`;
    const loadEl = document.getElementById('hudLoad');
    if (loadEl) loadEl.textContent = `${m.load}%`;
    const cycEl = document.getElementById('hudCycle');
    if (cycEl) cycEl.textContent = `${m.cycle_time} sec`;
    const rpmEl = document.getElementById('hudRpm');
    if (rpmEl) rpmEl.textContent = `${m.rpm ? m.rpm.toLocaleString() + ' RPM' : 'N/A'}`;
    const hrsEl = document.getElementById('hudHours');
    if (hrsEl) hrsEl.textContent = `${m.operating_hours ? m.operating_hours.toLocaleString() + ' h' : 'N/A'}`;

    const actBox = document.getElementById('hudActionText');
    if (actBox) {
      actBox.textContent = m.recommended_action || 'Operational parameters within normal engineering limits.';
    }

    // Mini sparkline trend chart inside HUD
    if (this.chartsManager && this.chartsManager.initHudSparkline) {
      this.chartsManager.initHudSparkline('hudTelemetryChart', m);
    } else if (this.chartsManager && this.chartsManager.initSlidePanelChart) {
      this.chartsManager.initSlidePanelChart('hudTelemetryChart', [
        Math.max(0, m.vibration - 0.4),
        Math.max(0, m.vibration - 0.2),
        m.vibration + 0.1,
        Math.max(0, m.vibration - 0.1),
        m.vibration + 0.3,
        m.vibration
      ]);
    }

    // Populate sub-components breakdown for inspection
    let components = null;
    if (window.factoryTwin && window.factoryTwin.machineObjects && window.factoryTwin.machineObjects[m.tag]) {
      components = window.factoryTwin.machineObjects[m.tag].userData.components;
    }
    if (!components || components.length === 0) {
      components = this.getMachineComponentList(m.tag, m.type);
    }
    this.populateMachineComponents(components);

    overlay.classList.remove('hidden');
  }

  // 18 & 19. SUB-COMPONENTS BREAKDOWN (CLICK TO INSPECT WITHOUT MOVING CAMERA)
  populateMachineComponents(components) {
    const tree = document.getElementById('hudComponentsTree');
    const detailBox = document.getElementById('hudCompDetailBox');
    const nameEl = document.getElementById('hudCompName');
    const descEl = document.getElementById('hudCompDesc');
    if (!tree) return;

    if (!components || components.length === 0) {
      tree.innerHTML = `<span class="hud-comp-empty" style="color: var(--text-dim); font-size: 11px;">Single integrated assembly unit</span>`;
      if (detailBox) detailBox.classList.add('hidden');
      return;
    }

    tree.innerHTML = components.map((c, idx) => `
      <button type="button" class="hud-comp-pill ${idx === 0 ? 'active' : ''}" data-idx="${idx}" title="Inspect ${c.name}">
        <span class="pill-dot">◆</span>
        <span>${c.name}</span>
      </button>
    `).join('');

    // Pre-populate first component detail
    if (components[0] && detailBox && nameEl && descEl) {
      nameEl.textContent = components[0].name;
      descEl.textContent = components[0].desc;
      detailBox.classList.remove('hidden');
    }

    // Click handler: updates component details WITHOUT moving or snapping the camera
    tree.querySelectorAll('.hud-comp-pill').forEach((pill, idx) => {
      pill.addEventListener('click', (e) => {
        e.stopPropagation();
        tree.querySelectorAll('.hud-comp-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        if (detailBox && nameEl && descEl && components[idx]) {
          nameEl.textContent = components[idx].name;
          descEl.textContent = components[idx].desc;
          detailBox.classList.remove('hidden');
        }
      });
    });
  }

  getMachineComponentList(tag, type) {
    const prefix = (tag || '').split('-')[0].toUpperCase();
    const map = {
      'CNC': [
        { name: "Cartridge Spindle Unit", desc: "18,000 RPM motorized spindle with ISO-40 tool interface." },
        { name: "Automatic Tool Magazine", desc: "30-pocket high-speed rotary tool changer magazine." },
        { name: "Work Table & Clamping Vice", desc: "Rigid multi-axis T-slot work table with hydraulic vise." },
        { name: "Spindle Drive Servo Motor", desc: "Siemens SIMOTICS synchronous servomotor with closed-loop encoder." },
        { name: "Coolant & Filtration System", desc: "70-bar through-spindle coolant unit with paper band filter." },
        { name: "Main Electrical Control Cabinet", desc: "Rittal IP54 enclosure with drive inverters and PLC I/O." },
        { name: "Safety Sliding Door", desc: "Interlocked safety door with reinforced polycarbonate viewing glass." }
      ],
      'ROB': [
        { name: "Axis 1 Turntable Base", desc: "360° rotational base joint with cycloidal reduction gearbox." },
        { name: "Axis 2 Shoulder & Lower Arm", desc: "High-torque vertical articulation arm with pneumatic balancer." },
        { name: "Axis 3 Elbow Joint", desc: "Heavy-duty sealed articulated elbow actuator." },
        { name: "Axis 4/5/6 Wrist Assembly", desc: "High-speed 3-axis spherical wrist with rotational flange." },
        { name: "Pneumatic End-Effector Gripper", desc: "Parallel double-acting pneumatic gripper jaws with magnetic position sensors." },
        { name: "Robot Controller Cabinet", desc: "IRC5 controller cabinet with Omnicore drive unit and teach pendant interface." },
        { name: "Safety Fence & Interlock Gate", desc: "Perimeter extruded aluminum mesh guarding with optical safety interlock." }
      ],
      'CV': [
        { name: "Conveyor Frame & Bed", desc: "Rigid extruded aluminum chassis with low-friction wear strips." },
        { name: "End Drive Pulley & Motor", desc: "0.75 kW SEW-Eurodrive gearmotor with crowned drive drum." },
        { name: "Heavy-Duty Modular Belt", desc: "Anti-static polyurethane modular link belt with positive tracking." },
        { name: "Optical Product Sensors", desc: "Diffuse reflection photoelectric sensors for part detection." },
        { name: "Emergency Stop Pull Wire", desc: "Full-length rope pull emergency stop safety switch." }
      ],
      'PRS': [
        { name: "Hydraulic Cylinder & Piston", desc: "200-ton double-acting hydraulic ram cylinder." },
        { name: "Upper Moving Ram", desc: "Precision guided slide ram with bronze gib wear plates." },
        { name: "Lower Bolster Plate & Die", desc: "Hardened tool-steel progressive forming die set." },
        { name: "Hydraulic Power Unit (HPU)", desc: "Variable displacement piston pump with accumulator manifold." },
        { name: "Safety Light Curtains", desc: "Category 4 optical safety light curtains for pinch point protection." }
      ],
      'QC': [
        { name: "Machine Vision Camera", desc: "12 MP industrial GigE vision camera with telecentric lens." },
        { name: "LED Ring & Darkfield Lighting", desc: "Multi-angle diffuse white LED ring illuminator." },
        { name: "Vision Controller Computer", desc: "Industrial fanless PC running deep-learning defect inspection." },
        { name: "Pneumatic Reject Diverter", desc: "High-speed pneumatic pusher gate for non-conforming part ejection." },
        { name: "Optical Trigger Sensor", desc: "Laser through-beam sensor for microsecond inspection capture." }
      ],
      'PKG': [
        { name: "Carton Infeed Feeder", desc: "Vacuum suction pick-and-place magazine carton dispenser." },
        { name: "Product Loading Station", desc: "Servo-driven pusher ram loading parts into corrugated cartons." },
        { name: "Hot-Melt Sealing Unit", desc: "Nordson hot-melt adhesive applicator nozzles and flap folders." },
        { name: "Thermal Barcode Labeler", desc: "Zebra industrial print-and-apply barcode / QR labeling engine." },
        { name: "Safety Enclosure & Interlocks", desc: "Full-height transparent polycarbonate interlocked enclosures." }
      ],
      'TST': [
        { name: "Pneumatic Test Fixture", desc: "High-precision bed-of-nails fixture with pneumatic clamping." },
        { name: "Electrical Measurement Unit", desc: "Digital multimeter & insulation resistance test instrumentation." },
        { name: "Industrial Test HMI", desc: "15-inch capacitive touchscreen displaying real-time V/I curves." },
        { name: "PASS / FAIL Beacon", desc: "Dual LED indicator tower with acoustic buzzer." }
      ],
      'FEED': [
        { name: "Vibratory Feeder Bowl", desc: "Polyurethane lined spiral bowl with electromagnetic drive." },
        { name: "Linear Track Feeder", desc: "Tuned frequency linear vibratory conveying track." },
        { name: "Bulk Hopper Bin", desc: "50-liter stainless steel bulk buffer storage hopper." },
        { name: "Optical Level Sensor", desc: "Ultrasonic / optical height sensor for automated bowl refill." }
      ],
      'SORT': [
        { name: "Sorting Diverter Gate", desc: "Pneumatic swinging diverter arm with cushioning damper." },
        { name: "Optical Inspection Bar", desc: "Multi-point reflective array for dimensional verification." },
        { name: "Dual Chute Buffer", desc: "Gravity rollers separating classified batch units." }
      ],
      'RAW': [
        { name: "Heavy Duty Pallet Rack", desc: "Galvanized upright frames with 4-ton load beams." },
        { name: "Standard Euro-Pallets", desc: "EPAL certified raw material delivery staging pallets." },
        { name: "RFID Staging Reader", desc: "Long-range UHF RFID portal scanning incoming warehouse goods." }
      ],
      'WH': [
        { name: "Multi-Tier Storage Racking", desc: "High-bay pallet racking system with wire mesh decking." },
        { name: "Barcoded Staging Bins", desc: "Serialized plastic storage totes with Code-128 tracking." },
        { name: "AGV Staging Waypoint", desc: "Floor-embedded optical line following and magnetic markers." }
      ],
      'PLC': [
        { name: "Siemens S7-1500 Controller", desc: "Redundant CPU 1518-4 PN/DP with PROFINET master." },
        { name: "Distributed ET200SP I/O", desc: "Fail-safe digital and analog input/output modules." },
        { name: "Industrial Ethernet Switch", desc: "Scalance managed switch with RSTP ring redundancy." },
        { name: "Online UPS Power Supply", desc: "SITOP 24V DC buffer module with lithium battery backup." }
      ]
    };

    return map[prefix] || [
      { name: "Drive Motor & Housing", desc: "Three-phase induction motor with IP66 sealed casing." },
      { name: "Power Transmission", desc: "Direct-drive coupling with mechanical torque limiter." },
      { name: "Sensor & Telemetry Unit", desc: "Vibration and thermocouple telemetry sensor pod." },
      { name: "Local Electrical Disconnect", desc: "Lockout/Tagout isolation safety disconnect switch." }
    ];
  }

  closeTwinMachineStats() {
    const overlay = document.getElementById('twinMachineStatsOverlay');
    if (overlay) overlay.classList.add('hidden');
    if (window.factoryTwin) {
      window.factoryTwin.selectedMachineTag = null;
      window.factoryTwin.updateMachineHighlightVisuals();
    }
  }

  // ZONE DETAIL OVERLAY HUD (WHEN A ZONE IS CLICKED)
  async showZoneDetail(zoneId) {
    try {
      const res = await fetch(`/api/zones/${zoneId}`).then(r => r.json());
      const z = res.zone;
      const stats = res.stats;
      const machines = res.machines;

      // Close machine overlay if open
      const machineOverlay = document.getElementById('twinMachineStatsOverlay');
      if (machineOverlay) machineOverlay.classList.add('hidden');

      const overlay = document.getElementById('twinZoneDetailOverlay');
      if (!overlay) return;

      document.getElementById('zoneHudCode').textContent = z.id;
      document.getElementById('zoneHudName').textContent = z.name;
      const statusBadge = document.getElementById('zoneHudStatus');
      if (statusBadge) {
        statusBadge.textContent = `● ${z.status}`;
        statusBadge.className = `slide-status-pill ${z.status === 'RUNNING' ? 'green' : z.status === 'WARNING' ? 'yellow' : 'red'}`;
      }

      document.getElementById('zoneHudDimBadge').textContent = `${z.size} • AREA: ${z.area} m²`;
      document.getElementById('zoneHudCoords').textContent = `X: ${z.x_range[0]}–${z.x_range[1]} m • Y: ${z.y_range[0]}–${z.y_range[1]} m • Origin (0,0,0)`;

      document.getElementById('zoneHudMachineCount').textContent = `${stats.running_machines} / ${stats.total_machines} Active`;
      document.getElementById('zoneHudEnergy').textContent = `${stats.total_energy_kw || z.energy_kwh} kW`;
      document.getElementById('zoneHudAlarms').textContent = `${res.alarms.length} Active`;
      document.getElementById('zoneHudHealth').textContent = `${stats.avg_health}%`;

      document.getElementById('zoneHudDesc').textContent = z.desc;

      // Equipment chips
      const chipsContainer = document.getElementById('zoneHudEquipmentChips');
      if (chipsContainer) {
        chipsContainer.innerHTML = machines.map(m => `
          <button class="zone-eq-btn" onclick="if(window.factoryTwin) window.factoryTwin.selectMachine('${m.tag}')">
            ${m.tag}
          </button>
        `).join('');
      }

      overlay.classList.remove('hidden');
    } catch (e) {
      console.warn('Error loading zone detail:', e);
    }
  }

  closeTwinZoneDetail() {
    const overlay = document.getElementById('twinZoneDetailOverlay');
    if (overlay) overlay.classList.add('hidden');
    if (window.factoryTwin) {
      window.factoryTwin.selectedZoneId = null;
      Object.keys(window.factoryTwin.zoneMeshes).forEach(zid => {
        const grp = window.factoryTwin.zoneMeshes[zid];
        if (grp && grp.userData.glowMesh) grp.userData.glowMesh.material.opacity = 0.0;
      });
    }
    document.querySelectorAll('.twin-zone-chip').forEach(c => c.classList.remove('active'));
  }

  // 18. MAINTENANCE PAGE DATA
  async loadMaintenanceData() {
    try {
      const data = await fetch('/api/maintenance').then(r => r.json());
      if (data.summary) {
        document.getElementById('maintTotal').textContent = data.summary.total_machines;
        document.getElementById('maintHealthy').textContent = data.summary.healthy;
        document.getElementById('maintSoon').textContent = data.summary.maintenance_soon;
        document.getElementById('maintHighRisk').textContent = data.summary.high_risk;
        document.getElementById('maintCritical').textContent = data.summary.critical;
      }

      this.rawMaintenanceData = data.table || [];
      this.renderMaintenanceTable(this.rawMaintenanceData);
      this.loadMaintenanceSchedules();

      // In the merged tab, automatically load predictive condition map & trend chart
      this.loadPredictiveData();
    } catch (e) {
      console.warn('Maintenance data load error:', e);
    }
  }

  async loadMaintenanceSchedules() {
    if (this.maintenanceSchedulesPollInFlight) return;
    this.maintenanceSchedulesPollInFlight = true;
    try {
      const response = await fetch('/api/maintenance/schedules', { headers: { Accept: 'application/json' } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || `Maintenance schedules returned HTTP ${response.status}.`);
      this.maintenanceScheduleSnapshot = data;
      this.maintenanceScheduleSnapshotAt = Date.now();
      this.renderMaintenanceSchedules();
    } catch (error) {
      const message = document.getElementById('maintenanceScheduleMessage');
      if (message) {
        message.textContent = `Unable to load zone maintenance: ${error.message}`;
        message.className = 'maintenance-schedule-message error';
      }
      console.error('Zone maintenance synchronization failed:', error);
    } finally {
      this.maintenanceSchedulesPollInFlight = false;
    }
  }

  escapeMaintenanceHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
  }

  formatMaintenanceCountdown(seconds) {
    const overdue = seconds < 0;
    let remaining = Math.abs(seconds);
    const days = Math.floor(remaining / 86400);
    remaining %= 86400;
    const hours = Math.floor(remaining / 3600);
    remaining %= 3600;
    const minutes = Math.floor(remaining / 60);
    const secs = remaining % 60;
    const clock = [hours, minutes, secs].map(value => String(value).padStart(2, '0')).join(':');
    return `${overdue ? 'OVERDUE -' : ''}${days ? `${days}d ` : ''}${clock}`;
  }

  async submitMaintenanceSchedule(event) {
    event.preventDefault();
    const message = document.getElementById('maintenanceScheduleMessage');
    const zoneId = document.getElementById('maintenanceZoneSelect').value;
    const localDate = document.getElementById('maintenanceScheduleTime').value;
    if (!localDate) {
      message.textContent = 'Choose a scheduled date and time.';
      message.className = 'maintenance-schedule-message error';
      return false;
    }

    try {
      const response = await fetch('/api/maintenance/schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          zone_id: zoneId,
          scheduled_at: new Date(localDate).toISOString(),
          note: document.getElementById('maintenanceScheduleNote').value.trim()
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || `Schedule request returned HTTP ${response.status}.`);
      this.maintenanceScheduleSnapshot = result;
      this.maintenanceScheduleSnapshotAt = Date.now();
      document.getElementById('maintenanceScheduleNote').value = '';
      message.textContent = 'Maintenance schedule saved. The PLC runtime and factory twin are synchronized.';
      message.className = 'maintenance-schedule-message success';
      this.renderMaintenanceSchedules();
    } catch (error) {
      message.textContent = error.message;
      message.className = 'maintenance-schedule-message error';
    }
    return false;
  }

  async runMaintenanceScheduleAction(scheduleId, action, enabled) {
    const message = document.getElementById('maintenanceScheduleMessage');
    const encodedId = encodeURIComponent(scheduleId);
    let path = `/api/maintenance/schedules/${encodedId}`;
    let method = 'POST';
    let body;
    if (action === 'override') {
      path += '/override';
      body = { enabled };
    }
    else if (action === 'complete') path += '/complete';
    else if (action === 'cancel') method = 'DELETE';
    else return;

    try {
      const response = await fetch(path, {
        method,
        headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || `Maintenance action returned HTTP ${response.status}.`);
      this.maintenanceScheduleSnapshot = result;
      this.maintenanceScheduleSnapshotAt = Date.now();
      message.textContent = action === 'complete'
        ? 'Maintenance marked complete. The zone will follow normal PLC logic and is not automatically restarted.'
        : action === 'override'
          ? enabled ? 'Operator override recorded. Normal PLC safety and run logic still apply.' : 'Maintenance hold reapplied.'
          : 'Future maintenance schedule cancelled.';
      message.className = 'maintenance-schedule-message success';
      this.renderMaintenanceSchedules();
    } catch (error) {
      message.textContent = error.message;
      message.className = 'maintenance-schedule-message error';
    }
  }

  renderMaintenanceSchedules() {
    const snapshot = this.maintenanceScheduleSnapshot;
    const zoneSelect = document.getElementById('maintenanceZoneSelect');
    const scheduleList = document.getElementById('maintenanceScheduleList');
    const eventList = document.getElementById('maintenanceEventList');
    if (!snapshot || !scheduleList || !eventList) return;

    if (zoneSelect && zoneSelect.options.length === 0) {
      zoneSelect.innerHTML = (snapshot.zones || []).map(zone =>
        `<option value="${this.escapeMaintenanceHtml(zone.id)}">${this.escapeMaintenanceHtml(zone.id)} · ${this.escapeMaintenanceHtml(zone.name)}</option>`
      ).join('');
    }

    const elapsed = Math.floor((Date.now() - this.maintenanceScheduleSnapshotAt) / 1000);
    const activeSchedules = (snapshot.schedules || []).filter(schedule =>
      schedule.status === 'scheduled' || schedule.status === 'due'
    );
    scheduleList.innerHTML = activeSchedules.length ? activeSchedules.map(schedule => {
      const remaining = Number(schedule.seconds_remaining || 0) - elapsed;
      const zone = (snapshot.zones || []).find(item => item.id === schedule.zone_id);
      const overridden = Boolean(schedule.manual_override);
      const statusText = schedule.status === 'scheduled'
        ? remaining <= 0 ? 'DUE · SHUTDOWN PENDING' : 'SCHEDULED'
        : overridden ? 'OVERDUE · OPERATOR OVERRIDE' : 'OVERDUE · ZONE HELD OFF';
      const statusClass = schedule.status === 'due' ? overridden ? 'overridden' : 'due' : 'scheduled';
      const countdown = this.formatMaintenanceCountdown(remaining);
      const controls = schedule.status === 'scheduled'
        ? `<button type="button" class="maintenance-action-btn" data-maint-action="cancel" data-schedule-id="${this.escapeMaintenanceHtml(schedule.id)}">Cancel</button>`
        : `<button type="button" class="maintenance-action-btn" data-maint-action="override" data-override-enabled="${overridden ? 'false' : 'true'}" data-schedule-id="${this.escapeMaintenanceHtml(schedule.id)}">${overridden ? 'Reapply hold' : 'Override hold'}</button>
           <button type="button" class="maintenance-action-btn complete" data-maint-action="complete" data-schedule-id="${this.escapeMaintenanceHtml(schedule.id)}">Mark complete</button>`;
      return `<article class="maintenance-schedule-card ${statusClass}">
        <div class="maintenance-schedule-main">
          <div class="maintenance-schedule-title">${this.escapeMaintenanceHtml(schedule.zone_id)} · ${this.escapeMaintenanceHtml(zone?.name || 'Factory zone')}</div>
          <div class="maintenance-schedule-meta">${this.escapeMaintenanceHtml(new Date(schedule.scheduled_at).toLocaleString())}${schedule.note ? ` · ${this.escapeMaintenanceHtml(schedule.note)}` : ''}</div>
        </div>
        <div class="maintenance-schedule-countdown">${this.escapeMaintenanceHtml(countdown)}</div>
        <span class="maintenance-schedule-status ${statusClass}">${this.escapeMaintenanceHtml(statusText)}</span>
        <div class="maintenance-schedule-actions">${controls}</div>
      </article>`;
    }).join('') : '<div class="maintenance-empty-state">No active zone maintenance schedules.</div>';

    eventList.innerHTML = (snapshot.events || []).length ? (snapshot.events || []).map(item =>
      `<div class="maintenance-event-row"><time>${this.escapeMaintenanceHtml(new Date(item.timestamp).toLocaleString())}</time><span class="maintenance-event-type">${this.escapeMaintenanceHtml(item.event.replace(/_/g, ' '))}</span><span>${this.escapeMaintenanceHtml(item.message)}</span></div>`
    ).join('') : '<div class="maintenance-empty-state">Maintenance schedule and override events will appear here.</div>';
  }

  renderMaintenanceTable(rows) {
    const tbody = document.getElementById('maintenanceTableBody');
    if (!tbody) return;

    tbody.innerHTML = rows.map(row => {
      const statusClass = row.status === 'Healthy' ? 'text-green' : row.status === 'Monitor' ? 'text-cyan' : row.status === 'Warning' ? 'text-amber' : 'text-red';
      const urgencyClass = (row.urgency || '').toLowerCase();
      const daysText = row.days_text || (row.days_to_go !== undefined ? `${row.days_to_go} days` : '30 days');
      const faultReason = row.fault_reason || 'Normal baseline telemetry; nominal vibration & thermal signature.';
      const suggestedOp = row.suggested_operation || 'Continue scheduled preventive calibration; no remediation required.';
      const installDate = row.install_date || '2022-04-10';
      const maintDate = row.last_maintenance_date || '2026-08-14';
      const maintAction = row.last_maintenance_action || 'Preventive inspection & lube';
      const operatedBy = row.operated_by || 'M. Vance (Lead Tech)';
      const reportFile = row.report_file || `MAINT-LOG-${row.tag}.txt`;
      const reportUrl = row.report_url || `/api/maintenance/${row.tag}/report`;
      const isCritical = (row.urgency === 'CRITICAL' || row.urgency === 'HIGH');
      const faultIcon = isCritical ? '⚠' : '✔';
      const faultColor = row.urgency === 'CRITICAL' ? 'var(--status-fault)' : row.urgency === 'HIGH' ? 'var(--status-orange)' : 'var(--text-main)';

      return `
        <tr>
          <!-- 1. TAG & Asset -->
          <td class="tag-cell" style="cursor: pointer;" onclick="window.factoryApp.openMachineModal('${row.tag}')">
            <div class="maint-hover-cell" title="${row.tag} - ${row.machine}">
              <span class="maint-cell-text-single">
                <strong style="color: var(--accent-cyan); font-family: var(--font-mono); font-size: 12.5px;">${row.tag}</strong>
                <span style="color: var(--text-dim); margin: 0 4px;">·</span>
                <span style="font-weight: 700; color: var(--text-main); font-size: 12px;">${row.machine}</span>
              </span>
              <div class="maint-detail-popover">
                <div class="popover-header-title">ASSET SPECIFICATION</div>
                <div class="popover-body-grid">
                  <div><span class="lbl">Asset Tag:</span> <span class="val" style="color: var(--accent-cyan);">${row.tag}</span></div>
                  <div><span class="lbl">Machine Name:</span> <span class="val">${row.machine}</span></div>
                  <div><span class="lbl">Classification:</span> <span class="val">${row.type}</span></div>
                  <div><span class="lbl">Location Zone:</span> <span class="val">${row.zone}</span></div>
                </div>
              </div>
            </div>
          </td>

          <!-- 2. Health -->
          <td class="text-right">
            <div class="maint-hover-cell" style="justify-content: flex-end;">
              <span class="maint-cell-text-single" style="text-align: right; font-family: var(--font-mono); font-weight: 700;">
                <span>${row.health}%</span> <span class="${statusClass}" style="font-size: 11px; margin-left: 4px;">● ${row.status}</span>
              </span>
              <div class="maint-detail-popover align-right">
                <div class="popover-header-title">HEALTH SCORE & STABILITY</div>
                <div class="popover-body-grid">
                  <div><span class="lbl">Overall Health:</span> <span class="val">${row.health}%</span></div>
                  <div><span class="lbl">Operating State:</span> <span class="val ${statusClass}">● ${row.status}</span></div>
                  <div><span class="lbl">Risk Priority:</span> <span class="val">${row.urgency || 'NOMINAL'}</span></div>
                </div>
              </div>
            </div>
          </td>

          <!-- 3. Fault Root Cause / Anomaly -->
          <td>
            <div class="maint-hover-cell">
              <span class="maint-cell-text-single" style="color: ${faultColor}; font-weight: 600;">
                <span style="font-weight: 800;">${faultIcon}</span> ${faultReason}
              </span>
              <div class="maint-detail-popover">
                <div class="popover-header-title" style="color: ${faultColor};">
                  ${isCritical ? 'CRITICAL FAULT ROOT CAUSE / ANOMALY' : 'DIAGNOSTIC STATUS SUMMARY'}
                </div>
                <div class="popover-body-text">
                  ${faultReason}
                </div>
              </div>
            </div>
          </td>

          <!-- 4. Suggested Remedial Operation -->
          <td>
            <div class="maint-hover-cell">
              <span class="maint-cell-text-single" style="color: var(--text-muted);">
                <span style="color: var(--accent-cyan); font-weight: 700;">➔</span> ${suggestedOp}
              </span>
              <div class="maint-detail-popover">
                <div class="popover-header-title">SUGGESTED REMEDIAL OPERATION</div>
                <div class="popover-body-text">
                  <span style="color: var(--accent-cyan); font-weight: 700;">➔</span> ${suggestedOp}
                </div>
              </div>
            </div>
          </td>

          <!-- 5. Scheduled Date & Countdown -->
          <td>
            <div class="maint-hover-cell">
              <span class="maint-cell-text-single" style="font-family: var(--font-mono); font-weight: 700;">
                <span>${row.scheduled_maintenance_date || '2026-11-05'}</span>
                <span class="days-countdown-badge ${urgencyClass}" style="padding: 1px 6px; font-size: 10px; margin-left: 4px; vertical-align: middle;">
                  ● ${daysText}
                </span>
              </span>
              <div class="maint-detail-popover align-right">
                <div class="popover-header-title">PREVENTIVE SERVICE SCHEDULE</div>
                <div class="popover-body-grid">
                  <div><span class="lbl">Scheduled Target Date:</span> <span class="val">${row.scheduled_maintenance_date || '2026-11-05'}</span></div>
                  <div><span class="lbl">Remaining Countdown:</span> <span class="val" style="color: ${faultColor};">${daysText}</span></div>
                  <div><span class="lbl">Urgency Classification:</span> <span class="val">${row.urgency || 'ROUTINE'}</span></div>
                </div>
              </div>
            </div>
          </td>

          <!-- 6. Predictive Date (ML RUL) -->
          <td style="font-family: var(--font-mono); font-size: 11.5px;">
            <div class="maint-hover-cell">
              <span class="maint-cell-text-single">
                <span style="color: var(--accent-cyan); font-weight: 700;">${row.predictive_maintenance_date || '2026-11-02'}</span>
                <small style="color: var(--text-dim); margin-left: 4px;">(${row.rul_hours ? row.rul_hours + 'h' : '--'})</small>
              </span>
              <div class="maint-detail-popover align-right">
                <div class="popover-header-title">MACHINE LEARNING RUL FORECAST</div>
                <div class="popover-body-grid">
                  <div><span class="lbl">Predicted Degradation Horizon:</span> <span class="val">${row.predictive_maintenance_date || '2026-11-02'}</span></div>
                  <div><span class="lbl">Remaining Useful Life (RUL):</span> <span class="val" style="color: var(--accent-cyan);">${row.rul_hours ? row.rul_hours + ' Operating Hours' : 'Nominal'}</span></div>
                  <div><span class="lbl">AI Model Confidence:</span> <span class="val">98.4% (Weibull Reliability curve)</span></div>
                </div>
              </div>
            </div>
          </td>

          <!-- 7. Installed & Last Service (Technician) -->
          <td style="font-size: 11px; font-family: var(--font-mono);">
            <div class="maint-hover-cell">
              <span class="maint-cell-text-single" style="color: var(--text-muted);">
                <span style="color: var(--text-dim);">Last:</span> ${maintDate} <span style="color: var(--text-dim);">·</span> <span style="color: var(--accent-cyan); font-weight: 600;">${operatedBy}</span>
              </span>
              <div class="maint-detail-popover align-right">
                <div class="popover-header-title">INSTALLATION & SERVICE RECORD</div>
                <div class="popover-body-grid">
                  <div><span class="lbl">Commissioning Date:</span> <span class="val">${installDate}</span></div>
                  <div><span class="lbl">Last Serviced Date:</span> <span class="val">${maintDate}</span></div>
                  <div><span class="lbl">Last Maintenance Action:</span> <span class="val">${maintAction}</span></div>
                  <div><span class="lbl">Assigned Field Tech:</span> <span class="val" style="color: var(--accent-cyan);">${operatedBy}</span></div>
                </div>
              </div>
            </div>
          </td>

          <!-- 8. Maintenance Detail Report -->
          <td style="text-align: center;">
            <div class="maint-actions-cluster">
              <button class="btn-report-view" onclick="window.openMaintenanceReportModal('${row.tag}')" title="View Detailed In-App Report">
                <i data-lucide="file-check"></i> Report
              </button>
              <a href="${reportUrl}" class="btn-report-download" download="${reportFile}" title="Download Certified Report Document">
                <i data-lucide="download"></i> File
              </a>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    if (window.lucide) {
      window.lucide.createIcons();
    }
    this.updatePlcMachineBadges();
  }

  applyMaintenanceFilters() {
    const filter = document.getElementById('maintUrgencyFilter')?.value || 'ALL';
    if (!this.rawMaintenanceData) return;
    const filtered = this.rawMaintenanceData.filter(row => {
      if (filter === 'ALL') return true;
      return row.urgency === filter;
    });
    this.renderMaintenanceTable(filtered);
  }

  // 19, 20, 21. PREDICTIVE MAINTENANCE DATA
  async loadPredictiveData() {
    try {
      const data = await fetch('/api/predictive').then(r => r.json());
      const map = data.condition_map;
      if (!map) return;

      const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
      setEl('condHealthyCount', map.healthy.length);
      setEl('condMonitorCount', map.monitor.length);
      setEl('condSoonCount', map.maintenance_soon.length);
      setEl('condCriticalCount', map.critical.length);

      const renderChips = (id, list) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = list.map(m => `<span class="cond-chip" onclick="window.factoryApp.openMachineModal('${m.tag}')">${m.tag}</span>`).join('');
      };

      renderChips('condHealthyChips', map.healthy);
      renderChips('condMonitorChips', map.monitor);
      renderChips('condSoonChips', map.maintenance_soon);
      renderChips('condCriticalChips', map.critical);

      if (this.chartsManager && this.chartsManager.initPredictiveTrendChart) {
        this.chartsManager.initPredictiveTrendChart();
      }
    } catch (e) {
      console.warn('Predictive data error:', e);
    }
  }

  // 22 & 23. ANALYTICS & PRODUCTION DATA POPULATION
  async loadAnalyticsData() {
    try {
      const data = await fetch('/api/analytics').then(r => r.json());
      this.currentAnalyticsData = data;
      this.renderProductionView(data.production);
      this.renderAnalyticsView(data);
    } catch (e) {
      console.warn('Analytics data load error:', e);
    }
  }

  renderProductionView(prod) {
    if (!prod) return;
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    const setWidth = (id, pct) => { const el = document.getElementById(id); if (el) el.style.width = pct; };

    setEl('prodStatTarget', `${prod.target?.toLocaleString() || 10000} Units`);
    setWidth('prodStatProgressFill', `${prod.achievement_rate || '84.2%'}`);
    setEl('prodStatProgressSub', `${prod.actual?.toLocaleString() || 8421} / ${prod.target?.toLocaleString() || 10000} (${prod.achievement_rate || '84.2%'})`);

    setEl('prodStatYield', `${prod.quality_rate || '99.72%'}`);
    setWidth('prodStatYieldFill', `${prod.quality_rate || '99.72%'}`);
    setEl('prodStatYieldSub', `${prod.rejected_units || 23} defectives quarantined`);

    setEl('prodStatCycleTime', `${prod.avg_cycle_time_sec || 8.4} sec`);
    setEl('prodStatCycleSub', `Target: ${prod.cycle_time_target_sec || 8.0} sec (+0.4s delta)`);

    if (prod.active_batch) {
      setEl('prodStatBatch', prod.active_batch.id || 'BATCH #A88-29');
      setEl('prodStatBatchSub', prod.active_batch.product || 'Automotive Chassis Block');
    }

    setEl('prodStatTakt', `${prod.takt_time_sec || 7.2} sec`);
    setEl('prodStatAvailability', `${prod.line_availability_pct || 96.4}%`);
    setEl('prodStatWip', `${prod.wip_units_total || 178} Units`);
    setEl('prodStatEta', `${prod.shift_eta || '13:48'}`);

    // Workstation Matrix Table
    const tbody = document.getElementById('productionStationMatrixBody');
    if (tbody && prod.station_matrix && prod.station_matrix.length > 0) {
      tbody.innerHTML = prod.station_matrix.map(st => {
        const statusClass = st.status.includes('Running') ? 'badge-status-running' : st.status.includes('Pacing') ? 'badge-status-pacing' : 'badge-status-queue';
        const statusIcon = st.status.includes('Running') ? '●' : '▲';
        return `
          <tr>
            <td class="tag-cell" style="cursor: pointer;" onclick="window.factoryApp.focusMachineByTag('${st.station}')">${st.station}</td>
            <td><strong>${st.name}</strong></td>
            <td>${st.operation}</td>
            <td>${st.target.toLocaleString()}</td>
            <td><strong>${st.actual.toLocaleString()}</strong></td>
            <td><span class="text-green">${st.fpy} (${st.scrap} scrap)</span></td>
            <td class="${st.cycle_time.startsWith('9.') ? 'text-amber' : ''}">${st.cycle_time}</td>
            <td><span class="${statusClass}">${statusIcon} ${st.status.toUpperCase()}</span></td>
            <td>${st.operator}</td>
          </tr>
        `;
      }).join('');
    }

    if (this.chartsManager && this.chartsManager.initProductionCharts) {
      this.chartsManager.initProductionCharts(prod);
    }
  }

  renderAnalyticsView(data) {
    if (!data) return;
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

    if (data.analytics_kpis) {
      setEl('analyticsMtbf', `${data.analytics_kpis.plant_mtbf_hrs} hrs`);
      setEl('analyticsMttr', `${data.analytics_kpis.plant_mttr_min} min`);
      setEl('analyticsCopq', `$${Number(data.analytics_kpis.copq_cost_usd).toFixed(2)}`);
      setEl('analyticsCo2', `${data.analytics_kpis.co2_emissions_kg} kg CO₂e`);
    }

    if (this.chartsManager) {
      if (this.chartsManager.initProductionCharts && data.production) {
        this.chartsManager.initProductionCharts(data.production);
      }
      if (this.chartsManager.initAnalyticsCharts) {
        this.chartsManager.initAnalyticsCharts(data);
      }
      if (this.chartsManager.initEnergyCharts) {
        this.chartsManager.initEnergyCharts(data.energy, data.energy_intensity);
      }
    }
  }

  // 24. ALARM CENTER
  renderAlarms(alarmData) {
    document.getElementById('alarmCountCrit').textContent = alarmData.counts.critical;
    document.getElementById('alarmCountWarn').textContent = alarmData.counts.warning;
    document.getElementById('alarmCountInfo').textContent = alarmData.counts.info;
    document.getElementById('sidebarAlarmBadge').textContent = alarmData.counts.total_active;

    const tbody = document.getElementById('alarmsTableBody');
    if (!tbody) return;

    tbody.innerHTML = alarmData.alarms.map(a => {
      const sevColor = a.severity === 'CRITICAL' ? 'var(--status-fault)' : a.severity === 'WARNING' ? 'var(--status-warning)' : 'var(--accent-blue)';
      const ackText = a.acknowledged ? 'ACKED' : 'ACKNOWLEDGE';
      return `
        <tr>
          <td style="font-family: var(--font-mono);">${a.time}</td>
          <td class="tag-cell" style="cursor: pointer;" onclick="window.factoryApp.focusMachineByTag('${a.tag}')">${a.tag}</td>
          <td><strong>${a.alarm}</strong><br><small style="color: var(--text-dim);">${a.details}</small></td>
          <td><strong style="color: ${sevColor};">${a.severity}</strong></td>
          <td><span style="color: ${a.status === 'ACTIVE' ? 'var(--status-fault)' : 'var(--text-dim)'};">${a.status}</span></td>
          <td>
            <button class="btn-ack-alarm" onclick="window.factoryApp.acknowledgeAlarm('${a.id}')">${ackText}</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  async acknowledgeAlarm(alarmId) {
    try {
      await fetch(`/api/alarms/${alarmId}/ack`, { method: 'POST' });
      const alarmsRes = await fetch('/api/alarms').then(r => r.json());
      this.renderAlarms(alarmsRes);
    } catch (e) {
      console.error(e);
    }
  }

  // 25. REPORTS
  async loadReportsData() {
    try {
      const reports = await fetch('/api/reports').then(r => r.json());
      const grid = document.getElementById('reportsGrid');
      if (!grid) return;

      grid.innerHTML = reports.map(rep => `
        <div class="report-card">
          <div class="report-card-title">${rep.title}</div>
          <div class="report-card-cat">${rep.category}</div>
          <div class="report-card-meta">
            <span>Generated: ${rep.generated}</span>
            <span>Size: ${rep.size}</span>
          </div>
          <div class="report-card-actions">
            <button class="btn-tool-secondary small" onclick="window.factoryApp.viewReportModal('${rep.id}')">VIEW</button>
            <button class="btn-primary-industrial small" onclick="window.factoryApp.exportReportDownload('${rep.id}', 'csv')">EXPORT CSV</button>
          </div>
        </div>
      `).join('');
    } catch (e) {
      console.warn('Reports error:', e);
    }
  }

  viewReportModal(repId) {
    document.getElementById('reportModalTitle').textContent = repId.replace('REP-', '') + ' REPORT';
    document.getElementById('reportModalBody').innerHTML = `
      <div style="font-family: var(--font-mono); font-size: 11.5px; line-height: 1.6; color: var(--text-main);">
        <p><strong>REPORT IDENTIFIER:</strong> ${repId}</p>
        <p><strong>GENERATED:</strong> 2026-10-07 10:42:31</p>
        <p><strong>PLANT FACILITY:</strong> Sector Alpha - Smart Operations</p>
        <hr style="border: 0; border-top: 1px solid var(--border-subtle); margin: 12px 0;">
        <p>Automated industrial telemetry verification across 24 field assets and SCADA registers.</p>
        <p style="margin-top: 8px;">• Total Shift Units: 8,421 (Achievement: 84.2%)<br>
        • Active Plant Alarms: 1 Critical (CV-005), 4 Warnings (MTR-003, CNC-002)<br>
        • OEE Composite Score: 87.4%</p>
      </div>
    `;
    this.currentReportModalId = repId;
    document.getElementById('reportModal').classList.remove('hidden');
  }

  exportCurrentReport(fmt) {
    if (this.currentReportModalId) {
      this.exportReportDownload(this.currentReportModalId, fmt);
    }
  }

  exportReportDownload(repId, fmt) {
    window.open(`/api/reports/${repId}/export?format=${fmt}`, '_blank');
  }

  closeReportModal() {
    document.getElementById('reportModal').classList.add('hidden');
  }

  // 26. ADMINISTRATION
  async loadAdminData() {
    try {
      const data = await fetch('/api/admin').then(r => r.json());
      const usersTable = document.getElementById('adminUsersTable');
      if (usersTable) {
        usersTable.innerHTML = data.users.map(u => `
          <tr>
            <td style="font-family: var(--font-mono); font-weight: 700; color: var(--accent-cyan);">${u.id}</td>
            <td>${u.name}</td>
            <td>${u.role}</td>
            <td><span class="text-green">${u.status}</span></td>
            <td style="font-family: var(--font-mono); font-size: 10.5px;">${u.last_login}</td>
          </tr>
        `).join('');
      }

      const sysList = document.getElementById('adminSystemList');
      if (sysList) {
        sysList.innerHTML = Object.entries(data.system).map(([k, v]) => `
          <div class="sys-row">
            <span class="k">${k.replace('_', ' ').toUpperCase()}</span>
            <span class="v">${v}</span>
          </div>
        `).join('');
      }
    } catch (e) {
      console.warn('Admin load error:', e);
    }
  }

  simulateScadaOfflineToggle() {
    this.scadaSimulatedOffline = !this.scadaSimulatedOffline;
    const banner = document.getElementById('scadaOfflineBanner');
    const scadaDot = document.getElementById('scadaDot');

    if (this.scadaSimulatedOffline) {
      banner.classList.remove('hidden');
      scadaDot.className = 'indicator-dot red';
      scadaDot.textContent = '⚠';
    } else {
      banner.classList.add('hidden');
      scadaDot.className = 'indicator-dot green';
      scadaDot.textContent = '●';
    }
  }

  // MACHINES GRID & FILTERS (ZONE-WISE WITH 3D REVIEW POP-UP)
  renderMachinesGrid(list) {
    const grid = document.getElementById('machinesCardsGrid');
    if (!grid) return;

    if (!list || list.length === 0) {
      grid.innerHTML = `<div style="padding: 40px; text-align: center; color: var(--text-dim); font-family: var(--font-mono);">No monitored assets match the selected filters.</div>`;
      return;
    }

    const ZONE_METADATA = {
      'ZONE-A': { code: 'ZONE A', name: 'Raw Material Warehouse', desc: 'Raw Inventory & Material Infeed Staging' },
      'ZONE-B': { code: 'ZONE B', name: 'Feeding & Sorting', desc: 'Vibratory Feeders & Part Separation' },
      'ZONE-C': { code: 'ZONE C', name: 'Machining Center', desc: '5-Axis CNC Milling & CNC Turning Stations' },
      'ZONE-D': { code: 'ZONE D', name: 'Quality Inspection', desc: 'Optical Vision & Automated Defect Rejection' },
      'ZONE-E': { code: 'ZONE E', name: 'Intermediate Buffer', desc: 'Dynamic Work-In-Progress Pallet Storage' },
      'ZONE-F': { code: 'ZONE F', name: 'Robotic Assembly', desc: '6-Axis Articulated Robots & Fixture Cells' },
      'ZONE-G': { code: 'ZONE G', name: 'Pressing / Fastening', desc: 'Hydraulic Press & Servo Fastening Stations' },
      'ZONE-H': { code: 'ZONE H', name: 'Final Testing', desc: 'Electrical & Calibration Functional Benches' },
      'ZONE-I': { code: 'ZONE I', name: 'Packaging', desc: 'Automated Boxing, Sealing & Palletizing' },
      'ZONE-J': { code: 'ZONE J', name: 'Finished Goods Warehouse', desc: 'High-Density Finished Inventory Storage' },
      'ZONE-K': { code: 'ZONE K', name: 'Dispatch & Logistics', desc: 'Loading Dock & Fleet Outbound Transfers' },
      'ZONE-L': { code: 'ZONE L', name: 'Control Room & SCADA', desc: 'Industrial PLC, DB & Command Terminals' }
    };

    const zoneOrder = ['ZONE-A', 'ZONE-B', 'ZONE-C', 'ZONE-D', 'ZONE-E', 'ZONE-F', 'ZONE-G', 'ZONE-H', 'ZONE-I', 'ZONE-J', 'ZONE-K', 'ZONE-L'];

    // Group machines by zone
    const zoneMap = {};
    list.forEach(m => {
      const z = m.zone || 'ZONE-A';
      if (!zoneMap[z]) zoneMap[z] = [];
      zoneMap[z].push(m);
    });

    // Sort zones to follow natural factory production line
    const sortedZones = Object.keys(zoneMap).sort((a, b) => {
      const idxA = zoneOrder.indexOf(a);
      const idxB = zoneOrder.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });

    grid.innerHTML = sortedZones.map(zoneKey => {
      const zoneMachines = zoneMap[zoneKey];
      const zMeta = ZONE_METADATA[zoneKey] || { code: zoneKey, name: zoneKey, desc: 'Manufacturing Zone' };

      const cardsHtml = zoneMachines.map(m => {
        const statusPill = m.status === 'RUNNING' ? 'green' : m.status === 'WARNING' ? 'yellow' : m.status === 'FAULT' ? 'red' : 'grey';
        return `
          <div class="machine-grid-card" id="machineCard-${m.tag}" data-machine-tag="${m.tag}" onclick="window.factoryApp.openMachineModal('${m.tag}')">
            <div class="mg-top">
              <div class="mg-identity">
                <span class="mg-tag">${m.tag}</span>
                <h4 class="mg-name">${m.name}</h4>
                <div class="mg-type-line">${zMeta.code} • ${m.type || 'Equipment Asset'}</div>
              </div>
              <div class="machine-status-stack">
                <span class="slide-status-pill ${statusPill}">● ${m.status}</span>
                <span class="plc-machine-state unmapped" data-plc-machine-state="${m.tag}">PLC NOT MAPPED</span>
              </div>
            </div>

            <!-- Machine details block with generous spacing -->
            <div class="mg-stats">
              <div class="stat-item">
                <span class="stat-k">Health Score</span>
                <span class="stat-v ${m.health < 75 ? 'text-amber' : 'text-green'}">${m.health}%</span>
              </div>
              <div class="stat-item">
                <span class="stat-k">Workload</span>
                <span class="stat-v">${m.load}%</span>
              </div>
              <div class="stat-item">
                <span class="stat-k">Temperature</span>
                <span class="stat-v">${m.temp}°C</span>
              </div>
              <div class="stat-item">
                <span class="stat-k">Vibration</span>
                <span class="stat-v ${m.vibration > 4 ? 'text-red' : ''}">${m.vibration} mm/s</span>
              </div>
            </div>

            <div class="mg-card-actions">
              <button class="btn-review-3d-model" onclick="event.stopPropagation(); window.open3DModelModal('${m.tag}')" title="Inspect 3D CAD Digital Model">
                <i data-lucide="box"></i>
                <span>Review 3D Model</span>
              </button>
              <button class="btn-card-diagnostics" onclick="event.stopPropagation(); window.factoryApp.openMachineModal('${m.tag}')" title="Open Full Diagnostics">
                <i data-lucide="file-text"></i>
                <span>Specs & Logs</span>
              </button>
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="machine-zone-group">
          <div class="machine-zone-header">
            <div class="zone-header-left">
              <span class="zone-badge-pill">${zMeta.code}</span>
              <div class="zone-header-text-wrap">
                <h3 class="zone-title-text">${zMeta.name}</h3>
                <span class="zone-desc-text">${zMeta.desc}</span>
              </div>
            </div>
            <div class="zone-header-right">
              <span class="zone-asset-count">${zoneMachines.length} Monitored ${zoneMachines.length === 1 ? 'Asset' : 'Assets'}</span>
            </div>
          </div>
          <div class="zone-cards-subgrid">
            ${cardsHtml}
          </div>
        </div>
      `;
    }).join('');

    if (window.lucide) {
      window.lucide.createIcons();
    }
  }

  applyMachineFilters() {
    const zoneVal = document.getElementById('machineZoneFilter').value;
    const statusVal = document.getElementById('machineStatusFilter').value;

    let filtered = this.machines;
    if (zoneVal !== 'ALL') {
      filtered = filtered.filter(m => m.zone === zoneVal || (m.zone && m.zone.toUpperCase().includes(zoneVal.toUpperCase())));
    }
    if (statusVal !== 'ALL') {
      filtered = filtered.filter(m => m.status === statusVal);
    }
    this.renderMachinesGrid(filtered);
  }

  filterMachinesByStatus(status) {
    this.switchView('machines');
    const select = document.getElementById('machineStatusFilter');
    if (select) {
      select.value = status;
      this.applyMachineFilters();
    }
  }

  // FLEET HEALTH STATUS EQUIPMENT POPOVER (OFFLINE EQUIPMENT LIST ETC.)
  toggleStatusEquipmentPopover(status = 'OFFLINE', event = null) {
    if (event) {
      event.stopPropagation();
    }
    const popover = document.getElementById('statusEquipmentPopover');
    if (!popover) return;

    if (!popover.classList.contains('hidden') && this.currentPopoverStatus === status) {
      this.closeStatusEquipmentPopover();
      return;
    }

    this.openStatusEquipmentPopover(status);
  }

  openStatusEquipmentPopover(status = 'OFFLINE') {
    const popover = document.getElementById('statusEquipmentPopover');
    if (!popover) return;

    this.currentPopoverStatus = status;

    const dotEl = document.getElementById('popoverStatusDot');
    const titleEl = document.getElementById('popoverTitle');
    const badgeEl = document.getElementById('popoverCountBadge');
    const listBody = document.getElementById('popoverEquipmentList');
    const allBtnText = document.getElementById('btnPopoverAllText');

    const statusColor = status === 'RUNNING' ? 'green' : status === 'WARNING' ? 'yellow' : status === 'FAULT' ? 'red' : 'grey';
    if (dotEl) {
      dotEl.className = `popover-status-dot ${statusColor}`;
    }
    if (titleEl) {
      titleEl.textContent = `${status} EQUIPMENT`;
    }
    if (allBtnText) {
      allBtnText.textContent = `View All in Machines Tab (${status})`;
    }

    // Filter equipment matching this status
    const matchingMachines = (this.machines || []).filter(m => (m.status || '').toUpperCase() === status.toUpperCase());
    
    if (badgeEl) {
      badgeEl.textContent = `${matchingMachines.length} ${matchingMachines.length === 1 ? 'Asset' : 'Assets'}`;
    }

    if (!listBody) return;

    if (matchingMachines.length === 0) {
      listBody.innerHTML = `
        <div class="popover-empty-notice">
          No equipment assets currently in ${status} state.
        </div>
      `;
    } else {
      listBody.innerHTML = matchingMachines.map(m => {
        const pillClass = m.status === 'RUNNING' ? 'green' : m.status === 'WARNING' ? 'yellow' : m.status === 'FAULT' ? 'red' : 'grey';
        const actionDesc = m.recommended_action || m.type || 'Equipment Asset';
        const zoneText = m.zone ? m.zone.replace('-', ' ') : 'ZONE';

        return `
          <div class="popover-equip-card" onclick="window.factoryApp.selectEquipmentFromStatusList('${m.tag}')" title="Inspect ${m.name} (${m.tag})">
            <div class="popover-equip-left">
              <div class="popover-equip-tag-row">
                <span class="equip-tag-badge">${m.tag}</span>
                <span class="equip-zone-pill">${zoneText}</span>
                <span class="equip-status-pill ${pillClass}">● ${m.status}</span>
              </div>
              <div class="popover-equip-name">${m.name}</div>
              <div class="popover-equip-desc">${actionDesc}</div>
            </div>
            <div class="popover-equip-right">
              <div class="popover-action-chip">
                <span>Inspect</span>
                <i data-lucide="arrow-right"></i>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    if (window.lucide) {
      window.lucide.createIcons();
    }

    popover.classList.remove('hidden');
  }

  closeStatusEquipmentPopover(event = null) {
    if (event) event.stopPropagation();
    const popover = document.getElementById('statusEquipmentPopover');
    if (popover) {
      popover.classList.add('hidden');
    }
  }

  selectEquipmentFromStatusList(tag) {
    // 1. Close the popover
    this.closeStatusEquipmentPopover();

    const m = (this.machines || []).find(x => x.tag.toUpperCase() === tag.toUpperCase());

    // 2. Switch to machine tab
    this.switchView('machines');

    // 3. Ensure machine filters display this machine (set status to machine's status)
    const select = document.getElementById('machineStatusFilter');
    const zoneSelect = document.getElementById('machineZoneFilter');
    if (select && m) {
      select.value = m.status; // Filter by OFFLINE so all offline machines are listed clearly
    } else if (select) {
      select.value = 'ALL';
    }
    if (zoneSelect) {
      zoneSelect.value = 'ALL';
    }
    this.applyMachineFilters();

    // 4. Pop the selected machine's diagnostic modal
    this.openMachineModal(tag);

    // 5. Scroll to and highlight card in the machines grid
    setTimeout(() => {
      const card = document.getElementById(`machineCard-${tag}`);
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.add('highlight-machine-card');
        setTimeout(() => {
          card.classList.remove('highlight-machine-card');
        }, 4000);
      }
    }, 200);
  }

  viewAllInStatusFilter() {
    const status = this.currentPopoverStatus || 'OFFLINE';
    this.closeStatusEquipmentPopover();
    this.filterMachinesByStatus(status);
  }

  // NAVIGATION SWITCHING (CLOSES DRAWER MENU ON SELECTION & FLUSH TOP ALIGNMENT)
  switchView(viewName) {
    if (viewName === 'predictive') viewName = 'maintenance';
    this.currentView = viewName;

    // Closable tab menu: close drawer automatically upon tab selection
    toggleSidebar(false);

    // Flush scroll to top cleanly to eliminate top gap carryover
    const vp = document.querySelector('.views-viewport');
    if (vp) vp.scrollTop = 0;

    document.querySelectorAll('.sidebar-nav .nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    document.querySelectorAll('.view-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === `view-${viewName}`);
    });

    if (viewName === 'maintenance') {
      this.loadMaintenanceData();
    } else if (viewName === 'production') {
      if (this.currentAnalyticsData?.production) {
        this.renderProductionView(this.currentAnalyticsData.production);
      }
      this.loadAnalyticsData();
    } else if (viewName === 'analytics') {
      if (this.currentAnalyticsData) {
        this.renderAnalyticsView(this.currentAnalyticsData);
      }
      this.loadAnalyticsData();
    }

    // When entering Digital Twin tab, trigger render resize
    if (viewName === 'digital-twin') {
      setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
        if (window.factoryTwin) {
          window.factoryTwin.populateToolbar();
        }
      }, 50);
    } else if (viewName === 'overview') {
      setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
      }, 50);
    }

    setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 100);
  }

  // 3D MODEL REVIEW POP-UP MODAL
  open3DModelModal(tag) {
    if (!tag) return;
    let m = this.machines.find(x => x.tag.toUpperCase() === tag.toUpperCase());
    if (!m && window.INITIAL_MACHINES) {
      m = window.INITIAL_MACHINES.find(x => x.tag.toUpperCase() === tag.toUpperCase());
    }
    if (!m) {
      // Fetch machine from backend if not found in memory
      fetch(`/api/machines/${tag}`)
        .then(r => r.json())
        .then(res => {
          if (res && res.machine) this.open3DModelModalWithData(res.machine);
        })
        .catch(err => console.error('Failed to load machine for 3D model:', err));
      return;
    }

    this.open3DModelModalWithData(m);
  }

  open3DModelModalWithData(m) {
    window.current3DPreviewTag = m.tag;

    const modal = document.getElementById('machine3DPreviewModal');
    if (!modal) return;

    document.getElementById('previewModalTag').textContent = m.tag;
    document.getElementById('previewModalName').textContent = m.name;
    document.getElementById('previewModalZone').textContent = m.zone || 'PRODUCTION LINE';

    const statusBadge = document.getElementById('previewModalStatus');
    if (statusBadge) {
      statusBadge.className = `modal-badge ${m.status === 'RUNNING' ? 'green' : m.status === 'WARNING' ? 'yellow' : m.status === 'FAULT' ? 'red' : 'grey'}`;
      statusBadge.textContent = `● ${m.status}`;
    }

    document.getElementById('previewModalMfg').textContent = m.manufacturer || 'Industrial Automation Core';
    document.getElementById('previewModalModel').textContent = m.model || m.type || 'Custom Asset';
    document.getElementById('previewModalInstall').textContent = m.install_date || '2023-01-15';
    const hEl = document.getElementById('previewModalHealth');
    if (hEl) {
      hEl.textContent = `${m.health || 95}%`;
      hEl.className = (m.health || 95) >= 80 ? 'text-green' : (m.health || 95) >= 60 ? 'text-cyan' : 'text-amber';
    }

    const btnRot = document.getElementById('btnModalRotate');
    if (btnRot) btnRot.classList.add('active');

    // Show modal immediately
    modal.classList.remove('hidden');

    if (window.lucide) {
      window.lucide.createIcons();
    }

    // Function to ensure Three.js canvas exists, is sized, and renders the model
    const setupAndRender3D = () => {
      const canvas = document.getElementById('modal3DPreviewCanvas');
      if (!canvas) return;

      if (!window.modalMachinePreview3D && window.MachinePreview3D) {
        window.modalMachinePreview3D = new window.MachinePreview3D('modal3DPreviewCanvas');
      }

      if (window.modalMachinePreview3D) {
        window.modalMachinePreview3D.autoRotate = true;
        window.modalMachinePreview3D.setMachine(m);
        window.modalMachinePreview3D.resize();
      }
    };

    // 1. Immediate call
    setupAndRender3D();

    // 2. Next animation frame (ensures modal has clientWidth)
    requestAnimationFrame(() => {
      setupAndRender3D();
    });

    // 3. Fallback timeout after CSS reflow
    setTimeout(() => {
      setupAndRender3D();
    }, 100);
  }

  // MAINTENANCE & DIAGNOSTIC REPORT MODAL
  async openMaintenanceReportModal(tag) {
    window.currentMaintReportTag = tag;
    try {
      const res = await fetch(`/api/maintenance/${tag}/report_detail`).then(r => r.json());
      const rep = res.report;
      if (!rep) return;

      document.getElementById('maintRepTag').textContent = rep.tag;
      document.getElementById('maintRepTitle').textContent = `OFFICIAL ASSET MAINTENANCE REPORT • ${rep.machine_name}`;
      document.getElementById('maintRepDocNo').textContent = `${rep.report_id} • COMPLIANCE: ${rep.standard_compliance}`;
      document.getElementById('maintRepHealth').textContent = `${rep.health_score}%`;

      const statusBadge = document.getElementById('maintRepStatusBadge');
      if (statusBadge) {
        statusBadge.className = `modal-badge ${rep.status === 'RUNNING' ? 'green' : rep.status === 'WARNING' ? 'yellow' : 'red'}`;
        statusBadge.textContent = `● ${rep.status}`;
      }

      const body = document.getElementById('maintReportModalBody');
      if (body) {
        body.innerHTML = `
          <div class="maint-report-card-body">
            <div class="maint-rep-header-strip">
              <div class="maint-rep-stat"><span class="k">ASSET TAG</span><span class="v">${rep.tag}</span></div>
              <div class="maint-rep-stat"><span class="k">ZONE / CELL</span><span class="v">${rep.zone}</span></div>
              <div class="maint-rep-stat"><span class="k">INSTALLED DATE</span><span class="v">${rep.installed_date}</span></div>
              <div class="maint-rep-stat"><span class="k">LAST SERVICE DATE</span><span class="v">${rep.last_service_date}</span></div>
            </div>

            <div class="maint-rep-diag-box ${rep.health_score >= 80 ? 'healthy' : ''}">
              <div class="maint-rep-diag-title">
                <i data-lucide="alert-triangle"></i>
                ROOT CAUSE FAULT & ANOMALY ANALYSIS:
              </div>
              <div class="maint-rep-diag-text">
                ${rep.fault_root_cause}
              </div>
            </div>

            <div class="maint-rep-action-box">
              <div class="maint-rep-action-title">
                <i data-lucide="wrench"></i>
                SUGGESTED ENGINEERING OPERATION & REMEDIATION PLAN:
              </div>
              <div class="maint-rep-diag-text">
                ${rep.suggested_operation}
              </div>
            </div>

            <div class="maint-rep-history-grid">
              <div class="pair"><span class="k">Scheduled Preventive Service:</span><span class="v">${rep.scheduled_maintenance_date}</span></div>
              <div class="pair"><span class="k">Countdown Days Remaining:</span><span class="v text-amber">${rep.days_to_go} Days</span></div>
              <div class="pair"><span class="k">Predictive ML Maintenance:</span><span class="v text-cyan">${rep.predictive_maintenance_date}</span></div>
              <div class="pair"><span class="k">Estimated RUL:</span><span class="v">${rep.estimated_rul_hours} Hours</span></div>
              <div class="pair"><span class="k">Last Service Action Performed:</span><span class="v">${rep.last_maintenance_action}</span></div>
              <div class="pair"><span class="k">Operating Technician / Lead:</span><span class="v">${rep.operating_technician}</span></div>
              <div class="pair"><span class="k">Calibration Sign-Off:</span><span class="v text-green">${rep.sign_off}</span></div>
              <div class="pair"><span class="k">Attached Work Order Document:</span><span class="v" style="color: var(--accent-cyan);">${rep.attached_file}</span></div>
            </div>
          </div>
        `;
      }

      document.getElementById('maintenanceReportModal').classList.remove('hidden');

      if (window.lucide) {
        window.lucide.createIcons();
      }
    } catch (e) {
      console.error('Error loading report modal:', e);
    }
  }

  // 30. KPI ANALYTICS & GRAPH MODAL CONTROLLER
  async openKpiModal(kpiKey, timeframe = 'SHIFT') {
    this.activeKpiKey = kpiKey;
    this.activeKpiTimeframe = timeframe;

    if (!this.currentAnalyticsData) {
      try {
        const res = await fetch('/api/analytics').then(r => r.json());
        this.currentAnalyticsData = res;
      } catch (err) {
        console.warn('Analytics fetch warning in KPI modal:', err);
      }
    }

    const data = this.currentAnalyticsData || {};
    const prod = data.production || {};
    const eff = data.efficiency || {};
    const energy = data.energy || {};
    const downtime = data.downtime || {};
    const kpis = data.analytics_kpis || {};

    let config = {
      category: 'PRODUCTION',
      title: 'PRODUCTION OUTPUT GRAPH',
      statusBadge: '● LIVE TELEMETRY',
      statusClass: 'green',
      trend: 'TREND +4.2%',
      chartTitle: 'Actual Output vs Target Production Pace',
      chartUnitBadge: 'Units / Hour',
      deepDiveTarget: 'production',
      deepDiveText: 'Open Full Production Page',
      chips: [],
      insightHtml: ''
    };

    if (kpiKey === 'production') {
      config = {
        category: 'PRODUCTION',
        title: 'PRODUCTION OUTPUT GRAPH',
        statusBadge: '● LIVE TELEMETRY',
        statusClass: 'green',
        trend: 'TREND +4.2%',
        chartTitle: 'Actual Output vs Target Production Pace',
        chartUnitBadge: 'Units / Hour',
        deepDiveTarget: 'production',
        deepDiveText: 'Open Full Production Page',
        chips: [
          { label: 'TOTAL SHIFT OUTPUT', val: `${prod.actual ? prod.actual.toLocaleString() : '8,421'} Units`, sub: `Shift Target: ${prod.target ? prod.target.toLocaleString() : '10,000'} Units` },
          { label: 'SCHEDULE ACHIEVEMENT', val: prod.achievement_rate || '84.2%', sub: 'Pacing +4.2% ahead of planned rate' },
          { label: 'QUALITY YIELD RATE', val: prod.quality_rate || '99.72%', sub: `${prod.rejected_units || 23} defectives quarantined` },
          { label: 'ESTIMATED SHIFT ETA', val: prod.shift_eta || '13:48', sub: `Takt Time: ${prod.takt_time_sec || 7.2}s • Cycle: ${prod.avg_cycle_time_sec || 8.4}s` }
        ],
        insightHtml: `<i data-lucide="info" class="insight-icon"></i><div><strong>AI Production Pace Analysis:</strong> Line output is pacing +4.2% ahead of target. Primary machining (CNC-001) and assembly (ROB-001) operating at nominal takt. Workstation CNC-002 cycle time variance is pacing slightly slower (+1.4s), but downstream WIP buffer BUF-01 is maintaining balance. Shift target completion projected for ${prod.shift_eta || '13:48'}.</div>`
      };
    } else if (kpiKey === 'efficiency') {
      config = {
        category: 'LINE EFFICIENCY',
        title: 'OVERALL EQUIPMENT EFFICIENCY',
        statusBadge: '● WORLD CLASS BENCHMARK',
        statusClass: 'green',
        trend: '+1.8% SHIFT AVG',
        chartTitle: 'Machine Operating Efficiency vs Target Benchmark (90.0%)',
        chartUnitBadge: '% Efficiency',
        deepDiveTarget: 'analytics',
        deepDiveText: 'Open Full Analytics Page',
        chips: [
          { label: 'OVERALL LINE EFFICIENCY', val: '91.2%', sub: '+1.8% above shift standard baseline' },
          { label: 'AVAILABILITY RATE', val: `${eff.availability || 92.1}%`, sub: 'Unplanned downtime loss: 17 min' },
          { label: 'PERFORMANCE SPEED', val: `${eff.performance || 94.8}%`, sub: 'Speed loss minimal across bay 1-4' },
          { label: 'QUALITY YIELD', val: `${eff.quality || 99.7}%`, sub: 'First pass yield: 99.72%' }
        ],
        insightHtml: `<i data-lucide="gauge" class="insight-icon"></i><div><strong>Efficiency Telemetry Insight:</strong> Overall factory efficiency stands at 91.2%, exceeding the 85.0% World Class standard. Robotic Handling (ROB-001: 95.1%) and 5-Axis Milling (CNC-001: 93.4%) demonstrate top tier efficiency. Twin Lathe CNC-002 is pacing at 78.2% due to tool checks; rebalancing feed rates will regain +3.8% line throughput.</div>`
      };
    } else if (kpiKey === 'oee') {
      config = {
        category: 'OEE ANALYTICS',
        title: 'OVERALL EQUIPMENT EFFECTIVENESS (OEE)',
        statusBadge: '● 87.4% WORLD CLASS',
        statusClass: 'green',
        trend: '+0.6% VS BENCHMARK',
        chartTitle: '7-Day OEE & Component Trend vs Benchmark (85.0%)',
        chartUnitBadge: '% Score',
        deepDiveTarget: 'analytics',
        deepDiveText: 'Open Full Analytics Page',
        chips: [
          { label: 'COMPOSITE OEE SCORE', val: '87.4%', sub: 'World-Class Target: 85.0%' },
          { label: 'AVAILABILITY (A)', val: `${eff.availability || 92.1}%`, sub: 'Operating Time / Planned Time (417/480m)' },
          { label: 'PERFORMANCE (P)', val: `${eff.performance || 94.8}%`, sub: 'Operating Speed / Ideal Run Rate' },
          { label: 'QUALITY (Q)', val: `${eff.quality || 99.7}%`, sub: 'Good Units / Total Units (8,398 / 8,421)' }
        ],
        insightHtml: `<i data-lucide="activity" class="insight-icon"></i><div><strong>TPM Reliability Assessment:</strong> Composite OEE is 87.4%, maintaining a +2.4% buffer above the 85.0% World-Class manufacturing benchmark. High quality yield (99.7%) and strong robotic performance (94.8%) offset minor availability losses from the Zone H conveyor stoppage.</div>`
      };
    } else if (kpiKey === 'energy') {
      config = {
        category: 'ENERGY & POWER',
        title: 'ENERGY CONSUMPTION & INTENSITY',
        statusBadge: '● OPTIMIZED LOAD',
        statusClass: 'green',
        trend: '-2.1% CONSUMPTION',
        chartTitle: 'Hourly Power Consumption & Energy Intensity (kWh / 100 units)',
        chartUnitBadge: 'kWh & Intensity',
        deepDiveTarget: 'analytics',
        deepDiveText: 'Open Full Analytics Page',
        chips: [
          { label: 'TOTAL SHIFT ENERGY', val: `${energy.total_kwh || '428.0'} kWh`, sub: '-2.1% vs baseline shift average' },
          { label: 'PEAK DEMAND POWER', val: `${energy.peak_kw || '512.4'} kW`, sub: 'Logged during simultaneous press stroke' },
          { label: 'SPECIFIC ENERGY INTENSITY', val: `${energy.energy_per_unit || '0.051 kWh / unit'}`, sub: 'Optimal 4.50 kWh / 100 units at 10:00' },
          { label: 'ESTIMATED CO2 IMPACT', val: `${kpis.co2_emissions_kg || '186.2'} kg CO₂e`, sub: '22.1g CO₂e per finished product' }
        ],
        insightHtml: `<i data-lucide="zap" class="insight-icon"></i><div><strong>Energy Optimization Telemetry:</strong> Plant energy usage decreased by 2.1% through dynamic drive idling and regenerative braking on ROB-001 (recovered 14.2 kWh). Peak load was curtailed at 512.4 kW, keeping factory operations well beneath high-tariff penalty thresholds.</div>`
      };
    } else if (kpiKey === 'downtime') {
      config = {
        category: 'AVAILABILITY LOSSES',
        title: 'DOWNTIME & AVAILABILITY LOSSES',
        statusBadge: '● 17 MIN UNPLANNED',
        statusClass: 'yellow',
        trend: '-12.5% BELOW SLA',
        chartTitle: 'Six Big Losses Breakdown (TPM Category & Minutes Lost)',
        chartUnitBadge: 'Minutes Lost',
        deepDiveTarget: 'analytics',
        deepDiveText: 'Open Full Analytics Page',
        chips: [
          { label: 'TOTAL UNPLANNED DOWNTIME', val: `${downtime.total_minutes || 17} min`, sub: 'SLA threshold limit: 25 min max' },
          { label: 'PLANT MTBF', val: `${kpis.plant_mtbf_hrs || 164.5} hrs`, sub: 'Mean Time Between Failures' },
          { label: 'PLANT MTTR', val: `${kpis.plant_mttr_min || 24.6} min`, sub: 'Mean Time To Repair / Recover' },
          { label: 'PRIMARY DOWNTIME REASON', val: 'Drive Jam (12 min)', sub: 'CV-005 infeed conveyor resolved' }
        ],
        insightHtml: `<i data-lucide="clock" class="insight-icon"></i><div><strong>Loss Categorization (Six Big Losses):</strong> Equipment Breakdown on conveyor CV-005 accounted for 12 min (70.6% of shift downtime). Idling and minor stops accumulated 14 min across assembly buffer. Total operating time reached 417 min of 480 min planned (92.1% availability).</div>`
      };
    } else if (kpiKey === 'rejects') {
      config = {
        category: 'QUALITY & SCRAP',
        title: 'QUALITY DEFECTS & SCRAP ANALYTICS',
        statusBadge: '● 99.72% YIELD',
        statusClass: 'green',
        trend: '-3.8% QUALITY LOSS',
        chartTitle: 'Defect Pareto Analysis (Frequency & Cumulative Impact)',
        chartUnitBadge: 'Pieces & Cum %',
        deepDiveTarget: 'production',
        deepDiveText: 'Open Full Production Page',
        chips: [
          { label: 'TOTAL REJECTED DEFECTS', val: `${prod.rejected_units || 23} Units`, sub: 'Total Scrap Loss: 0.28%' },
          { label: 'FIRST PASS YIELD (FPY)', val: prod.quality_rate || '99.72%', sub: 'Target quality benchmark: >99.50%' },
          { label: 'COST OF POOR QUALITY', val: `$${Number(kpis.copq_cost_usd || 412.50).toFixed(2)}`, sub: 'Scrap raw materials + energy overhead' },
          { label: 'PRIMARY DEFECT MODE', val: 'Dimensional Drift', sub: 'CNC-002 +0.04mm (43.5% of total scrap)' }
        ],
        insightHtml: `<i data-lucide="shield-alert" class="insight-icon"></i><div><strong>Pareto Root-Cause Finding:</strong> 43.5% of defective parts (10 pcs) were rejected at TST-001 laser scan due to dimensional tolerance drift on CNC-002 spindle thermal expansion. Automatic offset recalibration is scheduled to prevent further scrap generation.</div>`
      };
    }

    this.activeKpiDeepDiveTarget = config.deepDiveTarget;

    // Populate Modal Elements
    const catEl = document.getElementById('kpiModalCategory');
    if (catEl) catEl.textContent = config.category;

    const titleEl = document.getElementById('kpiModalTitle');
    if (titleEl) titleEl.textContent = config.title;

    const badgeEl = document.getElementById('kpiModalStatusBadge');
    if (badgeEl) {
      badgeEl.className = `modal-badge ${config.statusClass}`;
      badgeEl.textContent = config.statusBadge;
    }

    const trendEl = document.getElementById('kpiModalTrendPill');
    if (trendEl) trendEl.textContent = config.trend;

    const chartTitleEl = document.getElementById('kpiChartTitle');
    if (chartTitleEl) chartTitleEl.textContent = config.chartTitle;

    const unitBadgeEl = document.getElementById('kpiChartUnitBadge');
    if (unitBadgeEl) unitBadgeEl.textContent = config.chartUnitBadge;

    const deepDiveTextEl = document.getElementById('btnKpiDeepDiveText');
    if (deepDiveTextEl) deepDiveTextEl.textContent = config.deepDiveText;

    // Render 4 Summary Chips
    const summaryGrid = document.getElementById('kpiModalSummaryGrid');
    if (summaryGrid) {
      summaryGrid.innerHTML = config.chips.map(chip => `
        <div class="kpi-summary-chip">
          <span class="kpi-chip-label">${chip.label}</span>
          <span class="kpi-chip-val">${chip.val}</span>
          <span class="kpi-chip-sub">${chip.sub}</span>
        </div>
      `).join('');
    }

    // Render Insights Box
    const insightsBox = document.getElementById('kpiModalInsightsBox');
    if (insightsBox) {
      insightsBox.innerHTML = config.insightHtml;
    }

    // Update active timeframe button in modal header
    document.querySelectorAll('#kpiAnalyticsModal .btn-time-opt').forEach(btn => {
      btn.classList.toggle('active', btn.textContent.trim() === timeframe);
    });

    // Render Chart
    if (this.chartsManager && this.chartsManager.renderKpiModalChart) {
      this.chartsManager.renderKpiModalChart('kpiModalChart', kpiKey, this.currentAnalyticsData, timeframe);
    }

    // Refresh Lucide icons inside modal
    if (window.lucide) {
      window.lucide.createIcons();
    }

    // Show modal
    const modal = document.getElementById('kpiAnalyticsModal');
    if (modal) {
      modal.classList.remove('hidden');
    }
  }

  closeKpiModal() {
    const modal = document.getElementById('kpiAnalyticsModal');
    if (modal) modal.classList.add('hidden');
  }

  setKpiModalTimeframe(timeframe, btn) {
    this.activeKpiTimeframe = timeframe;
    if (btn && btn.parentElement) {
      btn.parentElement.querySelectorAll('.btn-time-opt').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    }
    if (this.chartsManager && this.activeKpiKey) {
      this.chartsManager.renderKpiModalChart('kpiModalChart', this.activeKpiKey, this.currentAnalyticsData, timeframe);
    }
  }

  navigateToKpiDeepDive() {
    const target = this.activeKpiDeepDiveTarget || 'production';
    this.closeKpiModal();
    this.switchView(target);
  }

  setupKeyboardShortcuts() {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const overlay = document.getElementById('searchResultsOverlay');
        if (overlay) overlay.classList.add('hidden');
        this.closeTwinMachineStats();
        this.closeTwinZoneDetail();
        this.closeMachineModal();
        this.closeReportModal();
        this.closeStatusEquipmentPopover();
        this.closeKpiModal();
        window.close3DModelModal();
        window.closeMaintenanceReportModal();
        toggleSidebar(false);
      }
    });

    document.addEventListener('click', (e) => {
      const popover = document.getElementById('statusEquipmentPopover');
      if (popover && !popover.classList.contains('hidden')) {
        const trigger = document.getElementById('counterColOffline');
        if (!popover.contains(e.target) && (!trigger || !trigger.contains(e.target))) {
          this.closeStatusEquipmentPopover();
        }
      }
    });
  }
}

// -------------------------------------------------------------
// GLOBAL HELPER FUNCTIONS
// -------------------------------------------------------------
function handleLogin() {
  const empId = document.getElementById('empIdInput').value || 'EMP-1024';
  const loginScreen = document.getElementById('loginScreen');
  const mainApp = document.getElementById('mainApp');

  loginScreen.classList.remove('active');
  setTimeout(() => {
    loginScreen.classList.add('hidden');
    mainApp.classList.remove('hidden');

    window.factoryApp = new SmartFactoryApp();
  }, 400);
}

function handleLogout() {
  const loginScreen = document.getElementById('loginScreen');
  const mainApp = document.getElementById('mainApp');

  mainApp.classList.add('hidden');
  loginScreen.classList.remove('hidden');
  setTimeout(() => {
    loginScreen.classList.add('active');
  }, 50);
}

function quickFillCredentials(empId) {
  document.getElementById('empIdInput').value = empId;
  document.getElementById('empPassInput').value = '12345678';
}

function switchView(viewName) {
  if (window.factoryApp) window.factoryApp.switchView(viewName);
}

function submitMaintenanceSchedule(event) {
  if (window.factoryApp) return window.factoryApp.submitMaintenanceSchedule(event);
  event.preventDefault();
  return false;
}

function clearGlobalSearch() {
  const input = document.getElementById('globalSearchInput');
  if (input) {
    input.value = '';
    document.getElementById('searchResultsOverlay').classList.add('hidden');
    document.getElementById('searchClearBtn').classList.add('hidden');
  }
}

function resetMachinePreviewCamera() {
  if (window.searchedMachinePreview) {
    window.searchedMachinePreview.resetCamera();
  }
}

function toggleMachinePreviewAutoRotate() {
  if (window.searchedMachinePreview) {
    const isRotating = window.searchedMachinePreview.toggleAutoRotate();
    const btn = document.getElementById('btnToggleRotatePreview');
    if (btn) btn.classList.toggle('active', isRotating);
  }
}

function closeTwinMachineStats() {
  if (window.factoryApp) window.factoryApp.closeTwinMachineStats();
}

function closeTwinZoneDetail() {
  if (window.factoryApp) window.factoryApp.closeTwinZoneDetail();
}

function openMachineModal(tag) {
  if (window.factoryApp) window.factoryApp.openMachineModal(tag);
}

function closeMachineModal() {
  if (window.factoryApp) window.factoryApp.closeMachineModal();
}

function changeMachineTimeframe(tf) {
  if (window.factoryApp) window.factoryApp.changeMachineTimeframe(tf);
}

function switchPerformanceMetric(metric) {
  if (window.factoryApp) window.factoryApp.switchPerformanceMetric(metric);
}

function filterHistoryTimeline(filter) {
  if (window.factoryApp) window.factoryApp.filterHistoryTimeline(filter);
}

function setCameraPreset(preset) {
  if (window.factoryTwin) window.factoryTwin.setCameraPreset(preset);
}

function setTwinMode(mode) {
  document.querySelectorAll('.btn-mode').forEach(b => {
    const isThis = b.dataset.mode === mode;
    b.classList.toggle('active', isThis);
    const radio = b.querySelector('.mode-radio');
    if (radio) radio.textContent = isThis ? '●' : '○';
  });

  if (window.factoryTwin) window.factoryTwin.setTwinMode(mode);
}

function toggleFlowAnimation() {
  if (window.factoryTwin) {
    const isRunning = window.factoryTwin.toggleFlowAnimation();
    const lbl = document.getElementById('flowPlayLabel');
    if (lbl) lbl.textContent = isRunning ? 'FLOW: RUNNING' : 'FLOW: PAUSED';
  }
}

function applyMachineFilters() {
  if (window.factoryApp) window.factoryApp.applyMachineFilters();
}

function filterMachinesByStatus(status) {
  if (window.factoryApp) window.factoryApp.filterMachinesByStatus(status);
}

function toggleStatusEquipmentPopover(status, event) {
  if (window.factoryApp) window.factoryApp.toggleStatusEquipmentPopover(status, event);
}

function closeStatusEquipmentPopover(event) {
  if (window.factoryApp) window.factoryApp.closeStatusEquipmentPopover(event);
}

function selectEquipmentFromStatusList(tag) {
  if (window.factoryApp) window.factoryApp.selectEquipmentFromStatusList(tag);
}

function viewAllInStatusFilter() {
  if (window.factoryApp) window.factoryApp.viewAllInStatusFilter();
}

function simulateScadaOfflineToggle() {
  if (window.factoryApp) window.factoryApp.simulateScadaOfflineToggle();
}

function closeReportModal() {
  if (window.factoryApp) window.factoryApp.closeReportModal();
}

function exportCurrentReport(fmt) {
  if (window.factoryApp) window.factoryApp.exportCurrentReport(fmt);
}

function toggleSidebar(forceState) {
  const sidebar = document.getElementById('appSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (!sidebar) return;

  const isOpen = (typeof forceState === 'boolean') ? forceState : !sidebar.classList.contains('open');

  sidebar.classList.toggle('open', isOpen);
  if (backdrop) {
    backdrop.classList.toggle('hidden', !isOpen);
  }
}

function toggleTwinRightSidebar(forceState) {
  const sidebar = document.getElementById('twinRightSidebar');
  const btn = document.getElementById('btnTwinRsToggle');
  if (!sidebar) return;

  const isCollapsed = (typeof forceState === 'boolean') 
    ? !forceState 
    : !sidebar.classList.contains('collapsed');

  sidebar.classList.toggle('collapsed', isCollapsed);
  if (btn) btn.classList.toggle('active', !isCollapsed);
}

function open3DModelModal(tag) {
  if (window.factoryApp) window.factoryApp.open3DModelModal(tag);
}

function close3DModelModal() {
  const modal = document.getElementById('machine3DPreviewModal');
  if (modal) modal.classList.add('hidden');
}

function toggleModal3DAutoRotate() {
  if (window.modalMachinePreview3D) {
    const isRotating = window.modalMachinePreview3D.toggleAutoRotate();
    const btn = document.getElementById('btnModalRotate');
    if (btn) btn.classList.toggle('active', isRotating);
  }
}

function resetModal3DCamera() {
  if (window.modalMachinePreview3D) {
    window.modalMachinePreview3D.resetCamera();
  }
}

function openMaintenanceReportModal(tag) {
  if (window.factoryApp) window.factoryApp.openMaintenanceReportModal(tag);
}

function closeMaintenanceReportModal() {
  const modal = document.getElementById('maintenanceReportModal');
  if (modal) modal.classList.add('hidden');
}

function downloadCurrentMaintenanceReport() {
  const tag = window.currentMaintReportTag || 'MTR-003';
  window.open(`/api/maintenance/${tag}/report`, '_blank');
}

function exportData(type) {
  window.open(`/api/reports/REP-PROD/export?format=csv`, '_blank');
}

// =============================================================
// CAD 3D NAVIGATION & THEME CONTROLS
// =============================================================

function setAppTheme(theme) {
  const isLight = (theme === 'light');
  if (isLight) {
    document.body.classList.add('light-industrial-theme');
    document.body.classList.remove('dark-industrial-theme');
  } else {
    document.body.classList.remove('light-industrial-theme');
    document.body.classList.add('dark-industrial-theme');
  }

  // Dashboard theme switcher
  const btnLight = document.getElementById('themeBtnLight');
  const btnDark = document.getElementById('themeBtnDark');
  if (btnLight) btnLight.classList.toggle('active', isLight);
  if (btnDark) btnDark.classList.toggle('active', !isLight);

  // Login screen theme switcher
  const loginBtnLight = document.getElementById('loginThemeBtnLight');
  const loginBtnDark = document.getElementById('loginThemeBtnDark');
  if (loginBtnLight) loginBtnLight.classList.toggle('active', isLight);
  if (loginBtnDark) loginBtnDark.classList.toggle('active', !isLight);

  localStorage.setItem('twin_theme_v2', isLight ? 'light' : 'dark');

  if (window.factoryTwin) {
    window.factoryTwin.setTheme(isLight ? 'light' : 'dark');
  }

  // Instant chart re-coloration on theme switch
  if (window.factoryApp && window.factoryApp.currentAnalyticsData) {
    window.factoryApp.renderAnalyticsView(window.factoryApp.currentAnalyticsData);
  }
}

function setInteractionMode(mode) {
  if (window.factoryTwin) {
    window.factoryTwin.setInteractionMode(mode);
  }
}

function focusCurrentSelectedObject() {
  if (window.factoryTwin) {
    window.factoryTwin.focusCurrentSelectedObject();
  }
}

function enterCurrentMachineInspection() {
  const currentTag = (window.factoryApp && window.factoryApp.selectedDigitalTwinTag) 
    ? window.factoryApp.selectedDigitalTwinTag 
    : 'CNC-001';
  if (window.factoryTwin) {
    window.factoryTwin.enterMachineInspection(currentTag);
  }
}

function exitCurrentMachineInspection() {
  if (window.factoryTwin) {
    window.factoryTwin.exitMachineInspection();
  }
}

function toggleCameraLock() {
  if (window.factoryTwin) {
    window.factoryTwin.toggleCameraLock();
  }
}

function openKpiModal(kpiKey, timeframe) {
  if (window.factoryApp) {
    window.factoryApp.openKpiModal(kpiKey, timeframe);
  }
}

function closeKpiModal() {
  if (window.factoryApp) {
    window.factoryApp.closeKpiModal();
  }
}

function setKpiModalTimeframe(timeframe, btn) {
  if (window.factoryApp) {
    window.factoryApp.setKpiModalTimeframe(timeframe, btn);
  }
}

function navigateToKpiDeepDive() {
  if (window.factoryApp) {
    window.factoryApp.navigateToKpiDeepDive();
  }
}

// Auto-initialize theme on initial script load
(function autoInitTheme() {
  const savedTheme = localStorage.getItem('twin_theme_v2') || 'light';
  setAppTheme(savedTheme);
})();

