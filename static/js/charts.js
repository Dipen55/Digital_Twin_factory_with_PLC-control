/**
 * SMART FACTORY DIGITAL TWIN - CHARTS ENGINE
 * Custom Industrial Chart.js visualizer with dark mode themes,
 * glowing line series, gradient fills, and dynamic timeframe updating.
 */

class FactoryChartsManager {
  constructor() {
    this.charts = {};
    this.initChartDefaults();
  }

  initChartDefaults() {
    if (!window.Chart) return;
    Chart.defaults.color = '#94a3b8';
    Chart.defaults.font.family = "'JetBrains Mono', monospace";
    Chart.defaults.font.size = 11;
    Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(14, 19, 27, 0.95)';
    Chart.defaults.plugins.tooltip.borderColor = '#334155';
    Chart.defaults.plugins.tooltip.borderWidth = 1;
    Chart.defaults.plugins.tooltip.titleColor = '#00f0ff';
    Chart.defaults.plugins.tooltip.bodyColor = '#f1f5f9';
    Chart.defaults.plugins.tooltip.padding = 10;
  }

  // 1. SLIDE PANEL TELEMETRY CHART
  initSlidePanelChart(canvasId, liveData = []) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    if (this.charts[canvasId]) {
      this.charts[canvasId].destroy();
    }

    const labels = ['-10s', '-8s', '-6s', '-4s', '-2s', 'NOW'];
    const data = liveData.length ? liveData : [2.1, 2.3, 2.0, 2.4, 2.2, 2.5];

    this.charts[canvasId] = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: 'Vibration (mm/s)',
          data: data,
          borderColor: '#00f0ff',
          backgroundColor: 'rgba(0, 240, 255, 0.1)',
          fill: true,
          tension: 0.35,
          borderWidth: 2,
          pointRadius: 3,
          pointBackgroundColor: '#00f0ff'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { color: 'rgba(30, 41, 59, 0.5)' } },
          y: { grid: { color: 'rgba(30, 41, 59, 0.5)' }, min: 0 }
        }
      }
    });
  }

  // 1b. IN-SITU HUD SPARKLINE CHART
  initHudSparkline(canvasId, machine) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;
    if (this.charts[canvasId]) {
      this.charts[canvasId].destroy();
    }
    const baseVib = machine ? machine.vibration : 2.5;
    const labels = ['-5m', '-4m', '-3m', '-2m', '-1m', 'NOW'];
    const data = [
      Math.max(0.2, (baseVib * 0.85).toFixed(1)),
      Math.max(0.2, (baseVib * 0.92).toFixed(1)),
      Math.max(0.2, (baseVib * 0.88).toFixed(1)),
      Math.max(0.2, (baseVib * 1.05).toFixed(1)),
      Math.max(0.2, (baseVib * 0.98).toFixed(1)),
      baseVib
    ];
    this.charts[canvasId] = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: 'Vibration Trend (mm/s)',
          data: data,
          borderColor: baseVib > 4.5 ? '#ef4444' : '#00f0ff',
          backgroundColor: baseVib > 4.5 ? 'rgba(239, 68, 68, 0.15)' : 'rgba(0, 240, 255, 0.15)',
          fill: true,
          tension: 0.35,
          borderWidth: 2,
          pointRadius: 3,
          pointBackgroundColor: baseVib > 4.5 ? '#ef4444' : '#00f0ff'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { color: 'rgba(30, 41, 59, 0.5)' } },
          y: { grid: { color: 'rgba(30, 41, 59, 0.5)' }, min: 0 }
        }
      }
    });
  }

  // 2. MACHINE DETAIL MODAL PERFORMANCE CHART WITH THRESHOLD LINES
  updateMachineModalChart(canvasId, historyPayload, selectedMetric = 'vibration') {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    if (this.charts[canvasId]) {
      this.charts[canvasId].destroy();
    }

    const labels = historyPayload.labels;
    const metricData = historyPayload.metrics[selectedMetric] || historyPayload.metrics['vibration'];
    const isLight = document.body.classList.contains('light-industrial-theme');

    const metricConfig = {
      vibration: {
        label: 'Measured Vibration (mm/s)',
        color: isLight ? '#0284c7' : '#00f0ff',
        fill: isLight ? 'rgba(2, 132, 199, 0.12)' : 'rgba(0, 240, 255, 0.15)',
        thresholds: [
          { label: 'Warning Threshold (4.5 mm/s)', val: 4.5, color: '#f59e0b', dash: [6, 4] },
          { label: 'Critical Alarm Limit (7.2 mm/s)', val: 7.2, color: '#ef4444', dash: [4, 4] }
        ]
      },
      temperature: {
        label: 'Operating Temperature (°C)',
        color: '#f59e0b',
        fill: 'rgba(245, 158, 11, 0.12)',
        thresholds: [
          { label: 'High Temp Warning (55 °C)', val: 55, color: '#f59e0b', dash: [6, 4] },
          { label: 'Thermal Trip Limit (70 °C)', val: 70, color: '#ef4444', dash: [4, 4] }
        ]
      },
      current: {
        label: 'Motor Current Draw (A)',
        color: '#10b981',
        fill: 'rgba(16, 185, 129, 0.12)',
        thresholds: [
          { label: 'Nominal Rating (20 A)', val: 20, color: isLight ? '#0284c7' : '#00f0ff', dash: [6, 4] },
          { label: 'Overcurrent Limit (32 A)', val: 32, color: '#ef4444', dash: [4, 4] }
        ]
      },
      load: {
        label: 'Load Factor (%)',
        color: '#6366f1',
        fill: 'rgba(99, 102, 241, 0.12)',
        thresholds: [
          { label: 'Target Load (80 %)', val: 80, color: '#10b981', dash: [6, 4] },
          { label: 'Overload Alarm (92 %)', val: 92, color: '#ef4444', dash: [4, 4] }
        ]
      },
      energy: {
        label: 'Energy Power Draw (kW)',
        color: '#ec4899',
        fill: 'rgba(236, 72, 153, 0.12)',
        thresholds: [
          { label: 'Target Power (45 kW)', val: 45, color: isLight ? '#0284c7' : '#00f0ff', dash: [6, 4] },
          { label: 'Peak Demand Limit (70 kW)', val: 70, color: '#ef4444', dash: [4, 4] }
        ]
      },
      production: {
        label: 'Production Output (Units)',
        color: '#38bdf8',
        fill: 'rgba(56, 189, 248, 0.12)',
        thresholds: [
          { label: 'Min Output Threshold (6,000)', val: 6000, color: '#f59e0b', dash: [6, 4] },
          { label: 'Target Shift Quota (8,500)', val: 8500, color: '#10b981', dash: [4, 4] }
        ]
      }
    }[selectedMetric] || {
      label: 'Metric',
      color: '#00f0ff',
      fill: 'rgba(0, 240, 255, 0.15)',
      thresholds: []
    };

    const datasets = [
      {
        label: metricConfig.label,
        data: metricData,
        borderColor: metricConfig.color,
        backgroundColor: metricConfig.fill,
        fill: true,
        tension: 0.3,
        borderWidth: 2.5,
        pointRadius: labels.length > 20 ? 1.5 : 3.5,
        pointBackgroundColor: metricConfig.color
      }
    ];

    if (metricConfig.thresholds) {
      metricConfig.thresholds.forEach(th => {
        datasets.push({
          label: th.label,
          data: labels.map(() => th.val),
          borderColor: th.color,
          borderDash: th.dash,
          borderWidth: 1.8,
          pointRadius: 0,
          fill: false
        });
      });
    }

    const gridColor = isLight ? 'rgba(203, 213, 225, 0.7)' : 'rgba(30, 41, 59, 0.5)';
    const textColor = isLight ? '#334155' : '#94a3b8';

    this.charts[canvasId] = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'top',
            labels: {
              boxWidth: 12,
              font: { size: 10.5 },
              color: textColor
            }
          }
        },
        scales: {
          x: {
            ticks: { color: textColor },
            grid: { color: gridColor }
          },
          y: {
            ticks: { color: textColor },
            grid: { color: gridColor }
          }
        }
      }
    });
  }

  // 3. PRODUCTION VIEW CHARTS (CUMULATIVE, HOURLY SCRAP, CYCLE TIME VARIANCE, WIP BUFFERS)
  initProductionCharts(prodData) {
    const isLight = document.body.classList.contains('light-industrial-theme');
    const gridColor = isLight ? 'rgba(203, 213, 225, 0.7)' : 'rgba(30, 41, 59, 0.5)';
    const textColor = isLight ? '#334155' : '#94a3b8';

    // 3.1 Cumulative Target vs Actual Progress
    const ctx1 = document.getElementById('chartProductionShift');
    if (ctx1) {
      if (this.charts['chartProductionShift']) this.charts['chartProductionShift'].destroy();
      const timeline = prodData?.hourly_timeline || {
        hours: ['06:00', '07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00'],
        target_cumulative: [1250, 2500, 3750, 5000, 6250, 7500, 8750, 10000, 10000],
        actual_cumulative: [1310, 2680, 4100, 5620, 7150, 8421, null, null, null]
      };

      this.charts['chartProductionShift'] = new Chart(ctx1, {
        type: 'line',
        data: {
          labels: timeline.hours,
          datasets: [
            {
              label: 'Target Plan (10,000 Units)',
              data: timeline.target_cumulative,
              borderColor: isLight ? '#0284c7' : '#00f0ff',
              borderDash: [5, 4],
              borderWidth: 2,
              pointRadius: 0,
              fill: false
            },
            {
              label: 'Min Baseline Pace',
              data: [800, 1600, 2400, 3200, 4000, 4800, 5600, 6400, 7200],
              borderColor: '#f59e0b',
              borderDash: [3, 3],
              borderWidth: 1.5,
              pointRadius: 0,
              fill: false
            },
            {
              label: 'Actual Output Units',
              data: timeline.actual_cumulative,
              borderColor: isLight ? '#0369a1' : '#38bdf8',
              backgroundColor: isLight ? 'rgba(2, 132, 199, 0.12)' : 'rgba(0, 240, 255, 0.12)',
              fill: true,
              borderWidth: 2.5,
              tension: 0.25,
              pointRadius: 4,
              pointBackgroundColor: isLight ? '#0369a1' : '#00f0ff'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: true,
              position: 'top',
              labels: { boxWidth: 12, font: { size: 10 }, color: textColor }
            }
          },
          scales: {
            x: { ticks: { color: textColor }, grid: { color: gridColor } },
            y: { ticks: { color: textColor }, grid: { color: gridColor }, min: 0, max: 11000 }
          }
        }
      });
    }

    // 3.2 Hourly Good Output vs Defect/Scrap & Yield Rate
    const ctxScrap = document.getElementById('chartProductionScrap');
    if (ctxScrap) {
      if (this.charts['chartProductionScrap']) this.charts['chartProductionScrap'].destroy();
      const hourlyHours = ['06:00', '07:00', '08:00', '09:00', '10:00', '11:00'];
      const hourlyGood = prodData?.hourly_timeline?.hourly_good?.filter(v => v !== null) || [1305, 1366, 1417, 1516, 1526, 1268];
      const hourlyScrap = prodData?.hourly_timeline?.hourly_scrap?.filter(v => v !== null) || [5, 4, 3, 4, 4, 3];
      const hourlyYield = prodData?.hourly_timeline?.hourly_quality_pct?.filter(v => v !== null) || [99.62, 99.71, 99.79, 99.74, 99.74, 99.76];

      this.charts['chartProductionScrap'] = new Chart(ctxScrap, {
        type: 'bar',
        data: {
          labels: hourlyHours,
          datasets: [
            {
              type: 'line',
              label: 'First Pass Yield % (Target: 99.5%)',
              data: hourlyYield,
              borderColor: '#10b981',
              borderWidth: 2,
              tension: 0.2,
              pointRadius: 4,
              pointBackgroundColor: '#10b981',
              yAxisID: 'yYield'
            },
            {
              type: 'bar',
              label: 'Good Units Produced',
              data: hourlyGood,
              backgroundColor: isLight ? 'rgba(2, 132, 199, 0.75)' : 'rgba(14, 165, 233, 0.65)',
              borderRadius: 3,
              yAxisID: 'yUnits'
            },
            {
              type: 'bar',
              label: 'Scrap Defectives (Total: 23)',
              data: hourlyScrap,
              backgroundColor: '#ef4444',
              borderRadius: 3,
              yAxisID: 'yScrap'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: true,
              position: 'top',
              labels: { boxWidth: 10, font: { size: 10 }, color: textColor }
            }
          },
          scales: {
            x: { ticks: { color: textColor }, grid: { display: false } },
            yUnits: {
              type: 'linear',
              position: 'left',
              ticks: { color: textColor },
              grid: { color: gridColor },
              min: 0,
              max: 1800,
              title: { display: true, text: 'Good Units', color: textColor, font: { size: 9 } }
            },
            yScrap: {
              type: 'linear',
              position: 'right',
              ticks: { color: '#ef4444' },
              grid: { display: false },
              min: 0,
              max: 15,
              title: { display: true, text: 'Scrap Units', color: '#ef4444', font: { size: 9 } }
            },
            yYield: {
              type: 'linear',
              position: 'right',
              display: false,
              min: 98.0,
              max: 100.0
            }
          }
        }
      });
    }

    // 3.3 Workstation Cycle Time Variance vs 8.0s Benchmark
    const ctxCT = document.getElementById('chartCycleTimeVariance');
    if (ctxCT) {
      if (this.charts['chartCycleTimeVariance']) this.charts['chartCycleTimeVariance'].destroy();
      const ctStations = prodData?.cycle_times?.map(c => c.station) || ['CNC-001', 'CNC-002', 'ROB-001', 'PRS-001', 'ASM-001', 'TST-001', 'PKG-001'];
      const ctActual = prodData?.cycle_times?.map(c => c.actual_ct) || [7.8, 9.4, 7.6, 8.1, 8.7, 7.9, 8.3];
      const ctColors = ctActual.map(val => val > 9.0 ? '#ef4444' : val > 8.4 ? '#f59e0b' : '#10b981');

      this.charts['chartCycleTimeVariance'] = new Chart(ctxCT, {
        type: 'bar',
        data: {
          labels: ctStations,
          datasets: [
            {
              type: 'line',
              label: 'Target Cycle Time Benchmark (8.0s)',
              data: [8.0, 8.0, 8.0, 8.0, 8.0, 8.0, 8.0],
              borderColor: '#10b981',
              borderDash: [5, 4],
              borderWidth: 2,
              pointRadius: 0,
              fill: false
            },
            {
              type: 'bar',
              label: 'Measured Workstation Cycle Time (s)',
              data: ctActual,
              backgroundColor: ctColors,
              borderRadius: 4
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: true,
              position: 'top',
              labels: { boxWidth: 10, font: { size: 10 }, color: textColor }
            }
          },
          scales: {
            x: { ticks: { color: textColor }, grid: { display: false } },
            y: {
              ticks: { color: textColor },
              grid: { color: gridColor },
              min: 5.0,
              max: 11.0,
              title: { display: true, text: 'Seconds / Unit', color: textColor, font: { size: 9 } }
            }
          }
        }
      });
    }

    // 3.4 Inter-Station WIP Buffer Capacity
    const ctxWip = document.getElementById('chartProductionWip');
    if (ctxWip) {
      if (this.charts['chartProductionWip']) this.charts['chartProductionWip'].destroy();
      const wipBuffers = prodData?.wip_buffers || [
        { buffer_id: 'BUF-01', name: 'CNC → ROB', current: 48, capacity: 60, pct: 80.0 },
        { buffer_id: 'BUF-02', name: 'ROB → PRS', current: 22, capacity: 50, pct: 44.0 },
        { buffer_id: 'BUF-03', name: 'PRS → ASM', current: 35, capacity: 50, pct: 70.0 },
        { buffer_id: 'BUF-04', name: 'ASM → QC', current: 58, capacity: 60, pct: 96.7 },
        { buffer_id: 'BUF-05', name: 'QC → PKG', current: 15, capacity: 40, pct: 37.5 }
      ];

      const wipLabels = wipBuffers.map(b => `${b.buffer_id} (${b.name})`);
      const wipCurrent = wipBuffers.map(b => b.current);
      const wipRemaining = wipBuffers.map(b => Math.max(0, b.capacity - b.current));
      const wipColors = wipBuffers.map(b => b.pct >= 90 ? '#ef4444' : b.pct >= 75 ? '#f59e0b' : '#0ea5e9');

      this.charts['chartProductionWip'] = new Chart(ctxWip, {
        type: 'bar',
        data: {
          labels: wipLabels,
          datasets: [
            {
              label: 'Current WIP Units',
              data: wipCurrent,
              backgroundColor: wipColors,
              borderRadius: 3
            },
            {
              label: 'Available Capacity',
              data: wipRemaining,
              backgroundColor: isLight ? 'rgba(203, 213, 225, 0.4)' : 'rgba(30, 41, 59, 0.6)',
              borderRadius: 3
            }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: true,
              position: 'top',
              labels: { boxWidth: 10, font: { size: 10 }, color: textColor }
            }
          },
          scales: {
            x: {
              stacked: true,
              ticks: { color: textColor },
              grid: { color: gridColor },
              title: { display: true, text: 'Buffer Units (Max Capacity)', color: textColor, font: { size: 9 } }
            },
            y: {
              stacked: true,
              ticks: { color: textColor, font: { size: 10 } },
              grid: { display: false }
            }
          }
        }
      });
    }
  }

  // 4. PREDICTIVE VIBRATION & FAILURE DEGRADATION TREND
  initPredictiveTrendChart() {
    const isLight = document.body.classList.contains('light-industrial-theme');
    const gridColor = isLight ? 'rgba(203, 213, 225, 0.7)' : 'rgba(30, 41, 59, 0.5)';
    const textColor = isLight ? '#334155' : '#94a3b8';

    const ctx = document.getElementById('chartPredictiveTrend');
    if (!ctx) return;

    if (this.charts['chartPredictiveTrend']) this.charts['chartPredictiveTrend'].destroy();

    this.charts['chartPredictiveTrend'] = new Chart(ctx, {
      type: 'line',
      data: {
        labels: ['Day -14', 'Day -10', 'Day -7', 'Day -4', 'Day -2', 'TODAY', 'In 24h', 'In 72h (RUL: 110h)'],
        datasets: [
          {
            label: 'ISO Vibration Threshold (4.5 mm/s)',
            data: [4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5],
            borderColor: '#f59e0b',
            borderDash: [6, 4],
            pointRadius: 0,
            fill: false
          },
          {
            label: 'Critical Trip Limit (7.2 mm/s)',
            data: [7.2, 7.2, 7.2, 7.2, 7.2, 7.2, 7.2, 7.2],
            borderColor: '#ef4444',
            borderDash: [4, 4],
            pointRadius: 0,
            fill: false
          },
          {
            label: 'Measured & Projected Vibration (mm/s)',
            data: [2.2, 2.5, 3.1, 4.8, 5.9, 6.8, 7.0, 7.8],
            borderColor: '#ff3860',
            backgroundColor: 'rgba(239, 68, 68, 0.18)',
            fill: true,
            tension: 0.3,
            borderWidth: 2.5,
            pointRadius: 4,
            pointBackgroundColor: '#ef4444'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: { boxWidth: 10, font: { size: 10 }, color: textColor }
          }
        },
        scales: {
          x: { ticks: { color: textColor }, grid: { color: gridColor } },
          y: { ticks: { color: textColor }, grid: { color: gridColor }, min: 1, max: 9 }
        }
      }
    });
  }

  // 5. FACTORY ANALYTICS CHARTS (7-DAY OEE, SIX BIG LOSSES, MTBF/MTTR, DEFECT PARETO)
  initAnalyticsCharts(analyticsData) {
    const isLight = document.body.classList.contains('light-industrial-theme');
    const gridColor = isLight ? 'rgba(203, 213, 225, 0.7)' : 'rgba(30, 41, 59, 0.5)';
    const textColor = isLight ? '#334155' : '#94a3b8';

    // 5.1 7-Day Historical OEE & Components Trend
    const ctxOee = document.getElementById('chartOeeTrend');
    if (ctxOee) {
      if (this.charts['chartOeeTrend']) this.charts['chartOeeTrend'].destroy();
      const oeeHistory = analyticsData?.oee_history_7d || {
        days: ['Mon (-6d)', 'Tue (-5d)', 'Wed (-4d)', 'Thu (-3d)', 'Fri (-2d)', 'Sat (-1d)', 'Today'],
        oee: [82.1, 84.5, 83.8, 86.2, 85.9, 88.1, 87.4],
        availability: [88.5, 90.2, 89.4, 91.8, 91.0, 93.0, 92.1],
        performance: [93.1, 94.0, 93.9, 94.2, 94.6, 95.0, 94.8],
        quality: [99.6, 99.7, 99.8, 99.7, 99.8, 99.7, 99.7]
      };

      this.charts['chartOeeTrend'] = new Chart(ctxOee, {
        type: 'line',
        data: {
          labels: oeeHistory.days,
          datasets: [
            {
              label: 'World-Class Benchmark (85.0%)',
              data: [85, 85, 85, 85, 85, 85, 85],
              borderColor: '#10b981',
              borderDash: [5, 4],
              borderWidth: 2,
              pointRadius: 0,
              fill: false
            },
            {
              label: 'Overall OEE %',
              data: oeeHistory.oee,
              borderColor: isLight ? '#0284c7' : '#00f0ff',
              backgroundColor: isLight ? 'rgba(2, 132, 199, 0.12)' : 'rgba(0, 240, 255, 0.15)',
              fill: true,
              borderWidth: 2.5,
              tension: 0.25,
              pointRadius: 4,
              pointBackgroundColor: isLight ? '#0284c7' : '#00f0ff'
            },
            {
              label: 'Availability %',
              data: oeeHistory.availability,
              borderColor: '#10b981',
              borderWidth: 1.5,
              borderDash: [3, 2],
              pointRadius: 3,
              fill: false
            },
            {
              label: 'Performance %',
              data: oeeHistory.performance,
              borderColor: '#6366f1',
              borderWidth: 1.5,
              pointRadius: 3,
              fill: false
            },
            {
              label: 'Quality %',
              data: oeeHistory.quality,
              borderColor: '#ec4899',
              borderWidth: 1.5,
              pointRadius: 3,
              fill: false
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: true,
              position: 'top',
              labels: { boxWidth: 10, font: { size: 10 }, color: textColor }
            }
          },
          scales: {
            x: { ticks: { color: textColor }, grid: { color: gridColor } },
            y: { ticks: { color: textColor }, grid: { color: gridColor }, min: 78, max: 102 }
          }
        }
      });
    }

    // 5.2 TPM Six Big Losses (Minutes Lost in Shift)
    const ctxLosses = document.getElementById('chartSixBigLosses');
    if (ctxLosses) {
      if (this.charts['chartSixBigLosses']) this.charts['chartSixBigLosses'].destroy();
      const losses = analyticsData?.six_big_losses || [
        { category: 'Breakdowns', loss_mins: 12.0, color: '#ef4444' },
        { category: 'Setup & Adjust', loss_mins: 8.0, color: '#f97316' },
        { category: 'Minor Stops', loss_mins: 14.0, color: '#f59e0b' },
        { category: 'Reduced Speed', loss_mins: 19.0, color: '#eab308' },
        { category: 'Process Scrap', loss_mins: 6.0, color: '#ec4899' },
        { category: 'Startup Loss', loss_mins: 4.0, color: '#8b5cf6' }
      ];

      this.charts['chartSixBigLosses'] = new Chart(ctxLosses, {
        type: 'bar',
        data: {
          labels: losses.map(l => l.category),
          datasets: [
            {
              label: 'Downtime / Loss (Minutes)',
              data: losses.map(l => l.loss_mins),
              backgroundColor: losses.map(l => l.color),
              borderRadius: 4
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => `${ctx.parsed.y} minutes lost (${ctx.label})`
              }
            }
          },
          scales: {
            x: { ticks: { color: textColor, font: { size: 10 } }, grid: { display: false } },
            y: {
              ticks: { color: textColor },
              grid: { color: gridColor },
              min: 0,
              max: 25,
              title: { display: true, text: 'Loss Minutes (Total: 63 min)', color: textColor, font: { size: 9 } }
            }
          }
        }
      });
    }

    // 5.3 Equipment Reliability Matrix (MTBF Hours vs MTTR Minutes)
    const ctxRel = document.getElementById('chartMtbfMttr');
    if (ctxRel) {
      if (this.charts['chartMtbfMttr']) this.charts['chartMtbfMttr'].destroy();
      const reliability = analyticsData?.reliability_by_machine || [
        { tag: 'CNC-001', mtbf_hrs: 185, mttr_mins: 18 },
        { tag: 'CNC-002', mtbf_hrs: 98, mttr_mins: 36 },
        { tag: 'ROB-001', mtbf_hrs: 240, mttr_mins: 12 },
        { tag: 'PRS-001', mtbf_hrs: 145, mttr_mins: 28 },
        { tag: 'ASM-001', mtbf_hrs: 112, mttr_mins: 31 },
        { tag: 'TST-001', mtbf_hrs: 210, mttr_mins: 15 },
        { tag: 'PKG-001', mtbf_hrs: 130, mttr_mins: 22 }
      ];

      this.charts['chartMtbfMttr'] = new Chart(ctxRel, {
        type: 'bar',
        data: {
          labels: reliability.map(r => r.tag),
          datasets: [
            {
              label: 'MTBF (Hours between Failures)',
              data: reliability.map(r => r.mtbf_hrs),
              backgroundColor: isLight ? '#0284c7' : '#0ea5e9',
              borderRadius: 3,
              yAxisID: 'yMtbf'
            },
            {
              label: 'MTTR (Minutes to Repair)',
              data: reliability.map(r => r.mttr_mins),
              backgroundColor: '#f59e0b',
              borderRadius: 3,
              yAxisID: 'yMttr'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: true,
              position: 'top',
              labels: { boxWidth: 10, font: { size: 10 }, color: textColor }
            }
          },
          scales: {
            x: { ticks: { color: textColor }, grid: { display: false } },
            yMtbf: {
              type: 'linear',
              position: 'left',
              ticks: { color: textColor },
              grid: { color: gridColor },
              min: 0,
              max: 280,
              title: { display: true, text: 'MTBF (Hours)', color: textColor, font: { size: 9 } }
            },
            yMttr: {
              type: 'linear',
              position: 'right',
              ticks: { color: '#f59e0b' },
              grid: { display: false },
              min: 0,
              max: 45,
              title: { display: true, text: 'MTTR (Minutes)', color: '#f59e0b', font: { size: 9 } }
            }
          }
        }
      });
    }

    // 5.4 Quality Defect Pareto Distribution (80/20 Rule)
    const ctxPareto = document.getElementById('chartDefectPareto');
    if (ctxPareto) {
      if (this.charts['chartDefectPareto']) this.charts['chartDefectPareto'].destroy();
      const paretoData = analyticsData?.defect_pareto || [
        { defect: 'Dimensional Tol.', count: 10, cum_pct: 43.5 },
        { defect: 'Surface Burr', count: 6, cum_pct: 69.6 },
        { defect: 'Thread Mismatch', count: 3, cum_pct: 82.6 },
        { defect: 'Gasket Seat', count: 2, cum_pct: 91.3 },
        { defect: 'Carton Flap', count: 2, cum_pct: 100.0 }
      ];

      this.charts['chartDefectPareto'] = new Chart(ctxPareto, {
        type: 'bar',
        data: {
          labels: paretoData.map(p => p.defect),
          datasets: [
            {
              type: 'line',
              label: 'Cumulative % (80% Cutoff)',
              data: paretoData.map(p => p.cum_pct),
              borderColor: '#ef4444',
              backgroundColor: 'rgba(239, 68, 68, 0.15)',
              borderWidth: 2,
              pointRadius: 4,
              pointBackgroundColor: '#ef4444',
              yAxisID: 'yPct'
            },
            {
              type: 'bar',
              label: 'Defect Frequency (Count)',
              data: paretoData.map(p => p.count),
              backgroundColor: isLight ? 'rgba(99, 102, 241, 0.8)' : '#6366f1',
              borderRadius: 3,
              yAxisID: 'yCount'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: true,
              position: 'top',
              labels: { boxWidth: 10, font: { size: 10 }, color: textColor }
            }
          },
          scales: {
            x: { ticks: { color: textColor, font: { size: 9.5 } }, grid: { display: false } },
            yCount: {
              type: 'linear',
              position: 'left',
              ticks: { color: textColor },
              grid: { color: gridColor },
              min: 0,
              max: 14,
              title: { display: true, text: 'Defects Count', color: textColor, font: { size: 9 } }
            },
            yPct: {
              type: 'linear',
              position: 'right',
              ticks: { color: '#ef4444' },
              grid: { display: false },
              min: 0,
              max: 110,
              title: { display: true, text: 'Cumulative %', color: '#ef4444', font: { size: 9 } }
            }
          }
        }
      });
    }
  }

  // 6. ENERGY ANALYTICS CHARTS (BY ZONE, TOP CONSUMERS, ENERGY INTENSITY)
  initEnergyCharts(energyData, energyIntensityData) {
    const isLight = document.body.classList.contains('light-industrial-theme');
    const gridColor = isLight ? 'rgba(203, 213, 225, 0.7)' : 'rgba(30, 41, 59, 0.5)';
    const textColor = isLight ? '#334155' : '#94a3b8';

    const ctx1 = document.getElementById('chartEnergyByZone');
    if (ctx1 && energyData) {
      if (this.charts['chartEnergyByZone']) this.charts['chartEnergyByZone'].destroy();

      const labels = energyData.by_zone.map(z => z.zone);
      const values = energyData.by_zone.map(z => z.kwh);
      const colors = energyData.by_zone.map(z => z.color);

      this.charts['chartEnergyByZone'] = new Chart(ctx1, {
        type: 'doughnut',
        data: {
          labels: labels,
          datasets: [{
            data: values,
            backgroundColor: colors,
            borderWidth: 2,
            borderColor: isLight ? '#ffffff' : '#0e131b'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'right',
              labels: { boxWidth: 10, font: { size: 9.5 }, color: textColor }
            }
          }
        }
      });
    }

    const ctx2 = document.getElementById('chartTopConsumers');
    if (ctx2 && energyData) {
      if (this.charts['chartTopConsumers']) this.charts['chartTopConsumers'].destroy();

      const labels = energyData.top_consumers.map(c => c.tag);
      const values = energyData.top_consumers.map(c => c.power_kw);

      this.charts['chartTopConsumers'] = new Chart(ctx2, {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [{
            label: 'Power Draw (kW)',
            data: values,
            backgroundColor: isLight ? '#0284c7' : '#0ea5e9',
            borderRadius: 4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: textColor }, grid: { display: false } },
            y: { ticks: { color: textColor }, grid: { color: gridColor } }
          }
        }
      });
    }

    const ctx3 = document.getElementById('chartEnergyIntensity');
    if (ctx3) {
      if (this.charts['chartEnergyIntensity']) this.charts['chartEnergyIntensity'].destroy();
      const intensity = energyIntensityData || {
        hours: ['06:00', '07:00', '08:00', '09:00', '10:00', '11:00'],
        kwh_per_100_units: [5.97, 5.28, 4.94, 4.59, 4.50, 5.40]
      };

      this.charts['chartEnergyIntensity'] = new Chart(ctx3, {
        type: 'line',
        data: {
          labels: intensity.hours,
          datasets: [
            {
              label: 'Energy Intensity (kWh / 100 Units)',
              data: intensity.kwh_per_100_units,
              borderColor: '#10b981',
              backgroundColor: isLight ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.18)',
              fill: true,
              borderWidth: 2.5,
              tension: 0.3,
              pointRadius: 4,
              pointBackgroundColor: '#10b981'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: true,
              position: 'top',
              labels: { boxWidth: 10, font: { size: 10 }, color: textColor }
            }
          },
          scales: {
            x: { ticks: { color: textColor }, grid: { color: gridColor } },
            y: {
              ticks: { color: textColor },
              grid: { color: gridColor },
              min: 3.5,
              max: 7.0,
              title: { display: true, text: 'kWh / 100 Units', color: textColor, font: { size: 9 } }
            }
          }
        }
      });
    }
  }

  // 12. DEDICATED KPI GRAPH & ANALYTICS MODAL VISUALIZER
  renderKpiModalChart(canvasId, kpiKey, analyticsData, timeframe = 'SHIFT') {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    if (this.charts[canvasId]) {
      this.charts[canvasId].destroy();
    }

    const isLight = document.body.classList.contains('light-industrial-theme');
    const gridColor = isLight ? 'rgba(203, 213, 225, 0.7)' : 'rgba(30, 41, 59, 0.5)';
    const textColor = isLight ? '#334155' : '#94a3b8';

    if (kpiKey === 'production') {
      const timeline = analyticsData?.production?.hourly_timeline || {
        hours: ['06:00', '07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00'],
        target_cumulative: [1250, 2500, 3750, 5000, 6250, 7500, 8750, 10000, 10000],
        actual_cumulative: [1310, 2680, 4100, 5620, 7150, 8439, null, null, null],
        hourly_good: [1305, 1366, 1417, 1516, 1526, 1286, null, null, null]
      };

      this.charts[canvasId] = new Chart(ctx, {
        type: 'line',
        data: {
          labels: timeline.hours,
          datasets: [
            {
              label: 'Planned Target (10,000 Units)',
              data: timeline.target_cumulative,
              borderColor: '#10b981',
              borderDash: [5, 4],
              borderWidth: 2,
              pointRadius: 0,
              fill: false
            },
            {
              label: 'Actual Output Units',
              data: timeline.actual_cumulative,
              borderColor: isLight ? '#0284c7' : '#00f0ff',
              backgroundColor: isLight ? 'rgba(2, 132, 199, 0.15)' : 'rgba(0, 240, 255, 0.15)',
              fill: true,
              borderWidth: 2.5,
              tension: 0.25,
              pointRadius: 4,
              pointBackgroundColor: isLight ? '#0284c7' : '#00f0ff'
            },
            {
              type: 'bar',
              label: 'Hourly Output (Units/hr)',
              data: timeline.hourly_good,
              backgroundColor: isLight ? 'rgba(14, 165, 233, 0.35)' : 'rgba(14, 165, 233, 0.25)',
              borderRadius: 3,
              yAxisID: 'yHourly'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: true, position: 'top', labels: { color: textColor, boxWidth: 10, font: { size: 10 } } }
          },
          scales: {
            x: { ticks: { color: textColor }, grid: { color: gridColor } },
            y: { ticks: { color: textColor }, grid: { color: gridColor }, min: 0, max: 11000, title: { display: true, text: 'Cumulative Units', color: textColor, font: { size: 9 } } },
            yHourly: { position: 'right', min: 0, max: 2000, grid: { display: false }, ticks: { color: textColor }, title: { display: true, text: 'Hourly Units', color: textColor, font: { size: 9 } } }
          }
        }
      });
    } else if (kpiKey === 'efficiency') {
      const effMachines = analyticsData?.efficiency?.machine_efficiency || [
        { tag: 'CNC-001', efficiency: 93.4 },
        { tag: 'CNC-002', efficiency: 78.2 },
        { tag: 'ROB-001', efficiency: 95.1 },
        { tag: 'PRS-001', efficiency: 88.6 },
        { tag: 'ASM-001', efficiency: 89.4 },
        { tag: 'TST-001', efficiency: 94.2 },
        { tag: 'PKG-001', efficiency: 81.3 }
      ];

      this.charts[canvasId] = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: effMachines.map(m => m.tag),
          datasets: [
            {
              type: 'line',
              label: 'Target Benchmark (90.0%)',
              data: effMachines.map(() => 90.0),
              borderColor: '#10b981',
              borderDash: [5, 4],
              borderWidth: 2,
              pointRadius: 0,
              fill: false
            },
            {
              label: 'Workstation Operating Efficiency %',
              data: effMachines.map(m => m.efficiency),
              backgroundColor: effMachines.map(m => m.efficiency >= 90 ? '#10b981' : m.efficiency >= 80 ? '#f59e0b' : '#ef4444'),
              borderRadius: 4
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: true, position: 'top', labels: { color: textColor, boxWidth: 10, font: { size: 10 } } }
          },
          scales: {
            x: { ticks: { color: textColor }, grid: { color: gridColor } },
            y: { ticks: { color: textColor }, grid: { color: gridColor }, min: 50, max: 100, title: { display: true, text: 'Efficiency %', color: textColor, font: { size: 9 } } }
          }
        }
      });
    } else if (kpiKey === 'oee') {
      const oeeHist = analyticsData?.oee_history_7d || {
        days: ['Mon (-6d)', 'Tue (-5d)', 'Wed (-4d)', 'Thu (-3d)', 'Fri (-2d)', 'Sat (-1d)', 'Today'],
        oee: [82.1, 84.5, 83.8, 86.2, 85.9, 88.1, 87.7],
        availability: [88.5, 90.2, 89.4, 91.8, 91.0, 93.0, 92.1],
        performance: [93.1, 94.0, 93.9, 94.2, 94.6, 95.0, 94.8],
        quality: [99.6, 99.7, 99.8, 99.7, 99.8, 99.7, 99.7]
      };

      this.charts[canvasId] = new Chart(ctx, {
        type: 'line',
        data: {
          labels: oeeHist.days,
          datasets: [
            {
              label: 'World-Class Benchmark (85%)',
              data: [85, 85, 85, 85, 85, 85, 85],
              borderColor: '#10b981',
              borderDash: [5, 4],
              borderWidth: 2,
              pointRadius: 0,
              fill: false
            },
            {
              label: 'Overall OEE %',
              data: oeeHist.oee,
              borderColor: isLight ? '#0284c7' : '#00f0ff',
              backgroundColor: isLight ? 'rgba(2, 132, 199, 0.15)' : 'rgba(0, 240, 255, 0.15)',
              fill: true,
              borderWidth: 2.5,
              tension: 0.25,
              pointRadius: 4,
              pointBackgroundColor: isLight ? '#0284c7' : '#00f0ff'
            },
            {
              label: 'Availability %',
              data: oeeHist.availability,
              borderColor: '#10b981',
              borderWidth: 1.5,
              borderDash: [3, 2],
              pointRadius: 3,
              fill: false
            },
            {
              label: 'Performance %',
              data: oeeHist.performance,
              borderColor: '#6366f1',
              borderWidth: 1.5,
              pointRadius: 3,
              fill: false
            },
            {
              label: 'Quality %',
              data: oeeHist.quality,
              borderColor: '#ec4899',
              borderWidth: 1.5,
              pointRadius: 3,
              fill: false
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: true, position: 'top', labels: { color: textColor, boxWidth: 10, font: { size: 10 } } }
          },
          scales: {
            x: { ticks: { color: textColor }, grid: { color: gridColor } },
            y: { ticks: { color: textColor }, grid: { color: gridColor }, min: 75, max: 102 }
          }
        }
      });
    } else if (kpiKey === 'energy') {
      const energyData = analyticsData?.energy_intensity || {
        hours: ['06:00', '07:00', '08:00', '09:00', '10:00', '11:00'],
        hourly_kwh: [78.2, 72.4, 70.1, 69.8, 68.9, 68.6],
        kwh_per_100_units: [5.97, 5.28, 4.94, 4.59, 4.50, 5.40]
      };

      this.charts[canvasId] = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: energyData.hours,
          datasets: [
            {
              type: 'bar',
              label: 'Hourly Consumption (kWh)',
              data: energyData.hourly_kwh,
              backgroundColor: isLight ? 'rgba(2, 132, 199, 0.7)' : 'rgba(14, 165, 233, 0.65)',
              borderRadius: 4,
              yAxisID: 'yKwh'
            },
            {
              type: 'line',
              label: 'Energy Intensity (kWh / 100 units)',
              data: energyData.kwh_per_100_units,
              borderColor: '#10b981',
              borderWidth: 2,
              tension: 0.25,
              pointRadius: 4,
              pointBackgroundColor: '#10b981',
              yAxisID: 'yIntensity'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: true, position: 'top', labels: { color: textColor, boxWidth: 10, font: { size: 10 } } }
          },
          scales: {
            x: { ticks: { color: textColor }, grid: { color: gridColor } },
            yKwh: { ticks: { color: textColor }, grid: { color: gridColor }, min: 40, max: 100, title: { display: true, text: 'Total kWh', color: textColor, font: { size: 9 } } },
            yIntensity: { position: 'right', ticks: { color: textColor }, grid: { display: false }, min: 3, max: 8, title: { display: true, text: 'kWh / 100 units', color: textColor, font: { size: 9 } } }
          }
        }
      });
    } else if (kpiKey === 'downtime') {
      const losses = analyticsData?.six_big_losses || [
        { category: 'Equipment Breakdowns', loss_mins: 12.0, impact_type: 'Availability', color: '#ef4444' },
        { category: 'Setup & Adjustments', loss_mins: 8.0, impact_type: 'Availability', color: '#f97316' },
        { category: 'Idling & Minor Stops', loss_mins: 14.0, impact_type: 'Performance', color: '#f59e0b' },
        { category: 'Reduced Running Speed', loss_mins: 19.0, impact_type: 'Performance', color: '#eab308' },
        { category: 'Process Defects / Scrap', loss_mins: 6.0, impact_type: 'Quality', color: '#ec4899' },
        { category: 'Startup / Ramping Loss', loss_mins: 4.0, impact_type: 'Quality', color: '#8b5cf6' }
      ];

      this.charts[canvasId] = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: losses.map(l => l.category),
          datasets: [
            {
              label: 'Minutes Lost in Shift',
              data: losses.map(l => l.loss_mins),
              backgroundColor: losses.map(l => l.color),
              borderRadius: 4
            }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false }
          },
          scales: {
            x: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'Minutes Lost', color: textColor, font: { size: 9 } } },
            y: { ticks: { color: textColor, font: { size: 10 } }, grid: { display: false } }
          }
        }
      });
    } else if (kpiKey === 'rejects') {
      const pareto = analyticsData?.defect_pareto || [
        { defect: 'Dimensional (+0.04mm)', count: 10, pct: 43.5, cum_pct: 43.5 },
        { defect: 'Surface Burr / Edge', count: 6, pct: 26.1, cum_pct: 69.6 },
        { defect: 'Thread Pitch Mismatch', count: 3, pct: 13.0, cum_pct: 82.6 },
        { defect: 'Gasket Misalignment', count: 2, pct: 8.7, cum_pct: 91.3 },
        { defect: 'Carton Flap Scuff', count: 2, pct: 8.7, cum_pct: 100.0 }
      ];

      this.charts[canvasId] = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: pareto.map(p => p.defect),
          datasets: [
            {
              type: 'line',
              label: 'Cumulative Defect %',
              data: pareto.map(p => p.cum_pct),
              borderColor: '#ec4899',
              borderWidth: 2,
              tension: 0.2,
              pointRadius: 4,
              pointBackgroundColor: '#ec4899',
              yAxisID: 'yCum'
            },
            {
              label: 'Reject Defect Count (Pcs)',
              data: pareto.map(p => p.count),
              backgroundColor: '#ef4444',
              borderRadius: 4,
              yAxisID: 'yCount'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: true, position: 'top', labels: { color: textColor, boxWidth: 10, font: { size: 10 } } }
          },
          scales: {
            x: { ticks: { color: textColor, font: { size: 10 } }, grid: { color: gridColor } },
            yCount: { ticks: { color: textColor }, grid: { color: gridColor }, min: 0, max: 15, title: { display: true, text: 'Rejected Pcs', color: textColor, font: { size: 9 } } },
            yCum: { position: 'right', ticks: { color: textColor }, grid: { display: false }, min: 0, max: 110, title: { display: true, text: 'Cumulative %', color: textColor, font: { size: 9 } } }
          }
        }
      });
    }
  }
}

window.FactoryChartsManager = FactoryChartsManager;
