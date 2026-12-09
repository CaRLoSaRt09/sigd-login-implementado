/* Copia de prototipo-referencia/reportes/reportes.css (Vicerrectoría). Vive dentro de un shadow root. */
export const ESTILOS = `:host {
    --bg-main: #f4f7fb; 
    --sidebar-bg: #f7fafb; 
    --border-color: #d7e1ec;
    --text-dark: #172b4d; 
    --text-muted: #60738a;
    
    /* Primario */
    --pr: #0f766e;
    --prh: #115e59;
    --prd: #134e4a;
    --prl: #e4f4f2;
    --prb: #c9dfdf;
    
    /* Semáforo */
    --green-bg: #dcfce7; 
    --green-text: #166534;
    --green-border: #bbf7d0;
    
    --yellow-bg: #fef3c7; 
    --yellow-text: #92400e; 
    --yellow-border: #fde68a;
    
    --red-bg: #fff1f0; 
    --red-text: #b42318; 
    --red-border: #fecaca;  
    
    --purple-bg: #f3e8ff; 
    --purple-text: #6b21a8;
    --purple-border: #d8b4fe;

    /* Durazno / Salvia */
    --pel: #fdebdc;
    --pe: #9a4b1f;
    --peb: #f7d0b9;
    
    --font: 'Inter', system-ui, -apple-system, sans-serif;
    --sh: 0 8px 24px rgba(23,43,77,.055);
    --shs: 0 5px 18px rgba(23,43,77,.045);
}
/* Botones con estilo unificado */
.btn-primary { background: linear-gradient(135deg, #0f766e, #0b625b); color: white; border: none; padding: 10px 18px; border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 8px; transition: all 0.18s ease; box-shadow: 0 5px 14px rgba(15,118,110,0.18); }
.btn-primary:hover { background: linear-gradient(135deg, #115e59, #134e4a); }
.btn-secondary { background-color: #fff; color: var(--text-dark); border: 1px solid var(--border-color); padding: 8px 16px; border-radius: 8px; font-size: 12.5px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 6px; transition: all 0.18s ease; }
.btn-secondary:hover { background-color: var(--prl); border-color: var(--pr); color: var(--prh); }
.btn-back { background: none; border: none; color: var(--pr); font-weight: 700; font-size: 12.5px; cursor: pointer; margin-bottom: 16px; display: flex; align-items: center; }
.btn-back:hover { text-decoration: underline; }

.card { background-color: white; border: 1px solid var(--border-color); border-radius: 16px; padding: 24px; box-shadow: var(--shs); }
.card-full { width: 100%; margin-bottom: 24px;}
.card-title { font-size: 16px; font-weight: 700; color: var(--text-dark); }
.card-title-upper { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-muted); }
.card-subtitle { font-size: 12.5px; color: var(--text-muted); margin-top: 4px; }

/* ================= COMPONENTES Y ESTADOS ================= */
.balance-header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 16px; }
.tag-meta { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; background-color: var(--prl); color: var(--prh); padding: 3px 8px; border-radius: 6px; display: inline-block; margin-bottom: 6px; }
.progress-group { margin-bottom: 16px; }
.progress-labels { display: flex; justify-content: space-between; font-size: 12.5px; font-weight: 600; margin-bottom: 6px; }
.progress-bar-container { width: 100%; background-color: var(--pn); height: 10px; border-radius: 9px; overflow: hidden; display: flex; }
.progress-bar { height: 100%; border-radius: 9px; }
.bar-muted { background-color: var(--text-muted); }
.bar-primary { background-color: var(--pr); border-radius: 9px 0 0 9px; }
.bar-pulse { background-color: #fbbf24; animation: pulseAnimation 2s infinite; }

.kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 20px; }
.kpi-card { padding: 24px; display: flex; flex-direction: column; justify-content: center; }
.kpi-label { font-size: 12px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; margin-bottom: 6px; letter-spacing: 0.05em; }
.kpi-value { font-size: 32px; font-weight: 700; }
.kpi-unit { font-size: 12.5px; color: var(--text-muted); margin-left: 8px;}
.kpi-subtext { font-size: 12.5px; font-weight: 600; margin-left: 8px;}

.incidents-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
.incident-box { padding: 16px; border-radius: 14px; display: flex; flex-direction: column; justify-content: space-between; border: 1px solid transparent; }
.box-red { background-color: var(--red-bg); border-color: var(--red-border); }
.box-gray { background-color: #fafafa; border-color: var(--border-color); }
.box-purple { background-color: var(--purple-bg); border-color: var(--purple-border); }
.badge { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; padding: 3px 8px; border-radius: 6px; display: inline-block; margin-bottom: 8px; }
.badge-red { background-color: var(--red-border); color: var(--red-text); }
.badge-gray { background-color: #e5e7eb; color: #4b5563; }
.badge-purple { background-color: #e9d5ff; color: var(--purple-text); }
.incident-box h4 { font-size: 14px; font-weight: 700; margin-bottom: 4px; color: var(--text-dark); }
.incident-box p { font-size: 12.5px; color: var(--text-muted); }
.link-action { background: none; border: none; font-size: 12.5px; font-weight: 700; text-align: left; cursor: pointer; display: inline-block; margin-top: 12px; }
.link-action:hover { text-decoration: underline; }

/* ================= TABLAS Y FILTROS ================= */
.filters-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; }
.filter-label { display: block; font-size: 12px; font-weight: 600; color: var(--text-muted); margin-bottom: 6px; }
.highlight-label { color: var(--prh); display: flex; align-items: center; gap: 6px; }
.filter-input { width: 100%; background-color: #fff; border: 1px solid var(--border-color); padding: 10px; border-radius: 8px; font-size: 13px; color: var(--text-dark); outline: none; transition: border-color .18s; }
.filter-input:focus { border-color: var(--pr); box-shadow: 0 0 0 3px rgba(15,118,110,0.12); }
.filter-actions { display: flex; justify-content: flex-end; gap: 12px; margin-top: 20px; border-top: 1px solid var(--border-color); padding-top: 16px; }

.table-card { padding: 0; overflow: hidden; }
.table-header { padding: 16px 24px; border-bottom: 1px solid var(--border-color); }
.custom-table { width: 100%; border-collapse: collapse; text-align: left; font-size: 13px; }
.custom-table th { background-color: rgba(234,240,246,0.72); color: var(--text-muted); font-size: 10.5px; padding: 12px 16px; text-transform: uppercase; letter-spacing: 0.08em; border-bottom: 1px solid var(--border-color); }
.custom-table td { padding: 14px 16px; border-bottom: 1px solid var(--border-color); vertical-align: middle; color: var(--text-dark); }
.custom-table tr:hover { background-color: rgba(234,240,246,0.4); }
.table-badge { padding: 4px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 600; border: 1px solid transparent; }
.badge-green-light { background-color: var(--green-bg); color: var(--green-text); border-color: var(--green-border); }
.badge-yellow-light { background-color: var(--yellow-bg); color: var(--yellow-text); border-color: var(--yellow-border); }
.badge-purple-light { background-color: var(--purple-bg); color: var(--purple-text); border-color: var(--purple-border); }
.btn-audit { background: white; border: 1px solid var(--border-color); padding: 6px 12px; border-radius: 8px; font-weight: 600; cursor: pointer; color: var(--text-dark); transition: all .15s; }
.btn-audit:hover { background-color: var(--prl); border-color: var(--pr); color: var(--prh); }

/* ================= GRÁFICAS Y UTILIDADES ================= */
.bg-gradient-green { background: linear-gradient(135deg, var(--pr), var(--prh)); color: #fff; }
.kpi-label-light { font-size: 12px; font-weight: 500; opacity: 0.85; text-transform: uppercase; }
.kpi-value-large { font-size: 32px; font-weight: 700; margin-top: 4px; }
.kpi-desc-light { font-size: 12px; margin-top: 8px; font-weight: 600; color: #d5ece9; }
.flex-row-between { display: flex; flex-direction: row; justify-content: space-between; align-items: center; }
.giant-icon { font-size: 36px; padding: 12px; border-radius: 14px; }
.giant-icon.bg-neutral { background-color: var(--pn); color: var(--pr); }
.flex-align-center { display: flex; align-items: center; }

.chart-view { display: none; }
.chart-view.active-chart { display: block; animation: fadeIn 0.3s ease-out forwards; }
.chart-view.hidden-chart { display: none; }

.bar-chart-box { background-color: #fafbfd; border: 1px solid var(--border-color); padding: 24px; border-radius: 14px; margin-top: 16px; }
.chart-labels { display: flex; justify-content: space-between; font-size: 12.5px; font-weight: 700; margin-bottom: 6px; }
.chart-bar-outer { width: 100%; background-color: var(--pn); height: 14px; border-radius: 999px; overflow: hidden; padding: 2px; border: 1px solid var(--border-color); }
.chart-bar-inner { height: 100%; border-radius: 999px; transition: width 0.5s ease; }
.bar-amber { background-color: #f59e0b; }

.circular-chart-box {
    background-color: #fafbfd; border: 1px solid var(--border-color);
    padding: 32px 24px; border-radius: 14px; margin-top: 16px;
    display: flex; align-items: center; justify-content: center; gap: 48px; flex-wrap: wrap;
}
.css-chart-wrapper { width: 200px; height: 200px; position: relative; }
.css-pie { width: 100%; height: 100%; border-radius: 50%; box-shadow: 0 4px 10px rgba(0,0,0,0.08); }
.css-donut { 
    width: 100%; height: 100%; border-radius: 50%; box-shadow: 0 4px 10px rgba(0,0,0,0.08); 
    -webkit-mask-image: radial-gradient(circle, transparent 55%, black 56%); mask-image: radial-gradient(circle, transparent 55%, black 56%);
}

.css-chart-resumen { background: conic-gradient(var(--pr) 0% 95.8%, #fbbf24 95.8% 100%); }
.css-chart-busqueda { background: conic-gradient(var(--green-text) 0% 70%, #f59e0b 70% 90%, var(--red-text) 90% 97%, var(--purple-text) 97% 100%); }
.css-chart-investigacion { background: conic-gradient(var(--pr) 0% 75.8%, #f59e0b 75.8% 100%); }
.css-chart-historico { background: conic-gradient(#9ca3af 0% 45.8%, var(--pr) 45.8% 100%); }

.circular-legend { display: flex; flex-direction: column; gap: 12px; }
.legend-item { display: flex; align-items: flex-start; gap: 12px; padding: 10px 14px; border-radius: 10px; transition: background 0.2s; border: 1px solid transparent; }
.legend-item:hover { background-color: rgba(255,255,255,0.8); border-color: var(--border-color); }
.legend-color { width: 14px; height: 14px; border-radius: 4px; margin-top: 3px; flex-shrink: 0; }
.bg-primary { background-color: var(--pr); }
.bg-amber { background-color: #f59e0b; }

.honor-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; }
.honor-box { padding: 16px; border-radius: 14px; border: 1px solid var(--border-color); background-color: #fafbfd; display: flex; gap: 14px; align-items: start; }
.honor-icon { font-size: 24px; }
.honor-tag { font-size: 10.5px; font-weight: 700; text-transform: uppercase; display: block; letter-spacing: 0.05em; }
.honor-box h4 { font-size: 13px; font-weight: 700; margin: 2px 0; color: var(--text-dark); }
.honor-box p { font-size: 12px; color: var(--text-muted); }

.historic-comparison { border: 1px solid var(--border-color); border-radius: 12px; overflow: hidden; }
.comparison-row { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; padding: 14px 18px; border-bottom: 1px solid var(--border-color); align-items: center; font-size: 13px; }
.comparison-row:last-child { border-bottom: none; }
.header-row { background-color: var(--pn); font-weight: 700; font-size: 11px; text-transform: uppercase; color: var(--text-muted); letter-spacing: 0.06em; }
.comp-col.text-center { text-align: center; }
.comp-col.text-right { text-align: right; }
.flex-end { display: flex; align-items: center; justify-content: flex-end; gap: 4px; }

/* Utilidades adicionales */
.text-success { color: var(--green-text); }
.text-warning { color: var(--yellow-text); }
.text-red { color: var(--red-text); }
.text-purple { color: var(--purple-text); }
.mt-2 { margin-top: 8px; }
.mt-4 { margin-top: 16px; }
.mt-6 { margin-top: 24px; }
.font-mono { font-family: monospace; }
.font-bold { font-weight: bold; }
.hidden-hard { display: none !important; }
.content-section { display: none; }
.view-active { display: block; animation: fadeIn 0.3s ease-out forwards; }
.view-hidden { display: none; }

@keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
@keyframes pulseAnimation { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
.pulse { animation: pulseAnimation 2s infinite; }
.ping-dot { width: 6px; height: 6px; background-color: var(--pr); border-radius: 50%; display: inline-block; animation: pulseAnimation 1.5s infinite; }

@media (max-width: 900px) {
    .comparison-row { grid-template-columns: 1fr; gap: 8px; text-align: left !important; }
    .comp-col { text-align: left !important; justify-content: flex-start !important; }
}
/* ===== Ajustes de integración al marco SIGD (shadow DOM) ===== */
:host { display: block; font-family: var(--font); color: var(--text-dark); }
* { box-sizing: border-box; margin: 0; padding: 0; }
button, input, select { font: inherit; }
.ti { font-size: 18px; }
.vr-hd { display: flex; align-items: flex-end; gap: 8px 16px; flex-wrap: wrap; margin-bottom: 20px; }
.vr-hd h1 { font-size: 26px; line-height: 32px; font-weight: 700; color: var(--text-dark); letter-spacing: -0.02em; }
.vr-hd p { margin-top: 2px; font-size: 13px; color: var(--text-muted); }
.vr-hd .acts { margin-left: auto; display: flex; gap: 8px; }
.giant-icon { display: grid; place-items: center; width: 60px; height: 60px; border-radius: 14px; flex: none; }
.giant-icon .ti { font-size: 34px; }
.giant-icon.bg-neutral { background-color: var(--pn); color: var(--pr); }
.btn-primary .ti, .btn-secondary .ti { font-size: 16px; }
/* Iconos que no existen en el set del SIGD (dibujados para este módulo) */
.ti-trending-up{--i:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 17l6-6 4 4 8-8'/%3E%3Cpath d='M14 7h7v7'/%3E%3C/svg%3E")}
.ti-trending-down{--i:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 7l6 6 4-4 8 8'/%3E%3Cpath d='M21 10v7h-7'/%3E%3C/svg%3E")}
.ti-filter{--i:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 4h16v2.2a2 2 0 0 1-.6 1.4L15 12v7l-6 2v-8.5L4.5 7.6A2 2 0 0 1 4 6.2z'/%3E%3C/svg%3E")}
.ti-trophy{--i:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z'/%3E%3Cpath d='M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3'/%3E%3C/svg%3E")}
.ti-award{--i:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='9' r='6'/%3E%3Cpath d='M9 14.2L8 21l4-2 4 2-1-6.8'/%3E%3C/svg%3E")}
.ti-rocket{--i:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 15c-1.5 1-2 3.5-2 6 2.5 0 5-.5 6-2'/%3E%3Cpath d='M9 15l-3-3c1.5-5 6-9 14-9 0 8-4 12.5-9 14z'/%3E%3Ccircle cx='15' cy='9' r='1.5'/%3E%3C/svg%3E")}

/* ================= AMPLIACIÓN MINUTA No. 18 ================= */
[hidden]{display:none!important}
#section-resumen > [data-card], #section-resumen > .vr-empty { margin: 0 0 24px; }
.vr-empty p { font-size: 13px; color: var(--text-muted); text-align: center; }
/* Barra de filtros compartida */
.vr-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: -6px 0 20px; }
.chips-lbl { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--text-muted); display: inline-flex; align-items: center; gap: 4px; margin-right: 2px; }
.chip { display: inline-flex; align-items: center; gap: 6px; background: #fff; border: 1px solid var(--border-color); border-radius: 999px; padding: 4px 6px 4px 12px; font-size: 12px; color: var(--text-muted); font-weight: 600; transition: all .15s; }
.chip.on { background: var(--prl); border-color: var(--pr); color: var(--prh); }
.chip select { border: 0; background: transparent; font: inherit; font-weight: 700; color: var(--text-dark); outline: none; cursor: pointer; padding: 2px 2px; }
.chip.on select { color: var(--prd); }
.chip-clear { border: 0; background: none; color: var(--red-text); font-size: 12px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; }
.chips-note { margin-left: auto; font-size: 11px; color: var(--yellow-text); background: var(--yellow-bg); border-radius: 6px; padding: 3px 8px; font-weight: 600; }
/* Vistas guardadas */
.vr-views { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 16px; }
.vchip { display: inline-flex; align-items: center; border: 1px solid var(--border-color); background: #fff; border-radius: 999px; font-size: 12px; font-weight: 600; color: var(--text-dark); padding: 5px 12px; cursor: pointer; }
span.vchip { padding: 0 4px 0 0; }
span.vchip > button { border: 0; background: none; font: inherit; color: inherit; cursor: pointer; padding: 5px 4px 5px 12px; }
.vchip .vx { padding: 4px; color: var(--text-muted); display: inline-flex; }
.vchip.on { background: var(--pr); border-color: var(--pr); color: #fff; }
.vchip.on .vx { color: #d1fae5; }
.vr-aviso { font-size: 12px; color: var(--green-text); font-weight: 600; display: inline-flex; align-items: center; gap: 4px; }
/* Tarjetas de reprobación */
.rp-top { align-items: flex-start; flex-wrap: wrap; gap: 14px; }
.rp-tools { display: flex; gap: 8px; flex-wrap: wrap; }
.segs { display: inline-flex; border: 1px solid var(--border-color); border-radius: 9px; overflow: hidden; background: #fff; }
.seg { border: 0; background: none; padding: 7px 11px; font-size: 12px; font-weight: 600; color: var(--text-muted); cursor: pointer; border-right: 1px solid var(--border-color); display: inline-flex; align-items: center; }
.seg:last-child { border-right: 0; }
.seg:hover { background: var(--prl); color: var(--prh); }
.seg.on { background: var(--pr); color: #fff; }
.rp-big { font-size: 15px; }
.rp-big.ok { color: var(--green-text); } .rp-big.warn { color: var(--yellow-text); } .rp-big.bad { color: var(--red-text); }
.crumbs { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; margin: 16px 0 10px; font-size: 12.5px; color: var(--text-muted); }
.crumb { border: 0; background: none; color: var(--pr); font-weight: 700; cursor: pointer; padding: 2px 4px; border-radius: 4px; font-size: 12.5px; }
.crumb:last-child { color: var(--text-dark); cursor: default; }
.crumb:not(:last-child):hover { background: var(--prl); }
.rp-bars { display: flex; flex-direction: column; gap: 6px; }
.rp-row { display: grid; grid-template-columns: minmax(140px, 220px) 1fr 92px 150px; align-items: center; gap: 12px; padding: 6px 8px; border-radius: 8px; }
.rp-row:hover { background: #f8fafc; }
.rp-lbl { font-size: 13px; font-weight: 600; color: var(--text-dark); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rp-lbl small, .rp-val small { display: block; font-size: 11px; color: var(--text-muted); font-weight: 500; }
.rp-track { height: 12px; background: #eef2f6; border-radius: 999px; overflow: hidden; }
.rp-bar { height: 100%; border-radius: 999px; transition: width .35s ease; }
.rp-bar.ok { background: #22c55e; } .rp-bar.warn { background: #f59e0b; } .rp-bar.bad { background: #ef4444; } .rp-bar.ev { background: var(--pr); }
.rp-val { font-family: monospace; font-weight: 700; font-size: 13px; text-align: right; color: var(--text-dark); }
.rp-go { text-align: right; }
.rp-go .link-action, .rp-tabla .link-action { font-size: 12px; background: none; border: 0; cursor: pointer; color: var(--pr); font-weight: 700; }
.muted-xs { font-size: 11px; color: var(--text-muted); }
.rp-legend { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 14px; font-size: 11.5px; color: var(--text-muted); align-items: center; }
.rp-legend .dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 5px; vertical-align: -1px; }
.dot.ok { background: #22c55e; } .dot.warn { background: #f59e0b; } .dot.bad { background: #ef4444; }
.rp-hint { margin-left: auto; font-style: italic; }
.rp-tabla, .vr-cmp { width: 100%; border-collapse: collapse; font-size: 13px; }
.rp-tabla th, .vr-cmp th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: var(--text-muted); padding: 8px 10px; border-bottom: 1px solid var(--border-color); }
.rp-tabla td, .vr-cmp td { padding: 9px 10px; border-bottom: 1px solid #eef2f6; }
.rp-pill { font-family: monospace; font-weight: 700; padding: 3px 8px; border-radius: 999px; font-size: 12px; }
.rp-pill.ok { background: var(--green-bg); color: var(--green-text); } .rp-pill.warn { background: var(--yellow-bg); color: var(--yellow-text); } .rp-pill.bad { background: var(--red-bg); color: var(--red-text); }
.empty { font-size: 13px; color: var(--text-muted); padding: 18px 0; text-align: center; }
/* Incumplimientos */
.count-pill { display: inline-block; min-width: 22px; text-align: center; font-size: 12px; background: var(--red-text); color: #fff; border-radius: 999px; padding: 1px 7px; margin-left: 6px; vertical-align: 2px; }
.inc-list { margin-top: 14px; display: flex; flex-direction: column; gap: 8px; }
.inc-row { display: flex; align-items: center; gap: 12px; padding: 10px 14px; border: 1px solid var(--red-border); background: var(--red-bg); border-radius: 10px; }
.inc-x { color: var(--red-text); font-size: 16px; }
.inc-main { flex: 1; min-width: 0; }
.inc-main b { display: block; font-size: 13px; color: var(--text-dark); }
.inc-main small { font-size: 11.5px; color: var(--text-muted); }
.inc-row .link-action { background: none; border: 0; cursor: pointer; font-weight: 700; font-size: 12px; white-space: nowrap; }
.stars { color: #f59e0b; letter-spacing: 1px; font-size: 13px; } .stars .off { color: #d7e1ec; }
/* Panel lateral */
.vr-scrim { position: fixed; inset: 0; background: rgba(23,43,77,.28); z-index: 90; }
.vr-drawer { position: fixed; top: 0; right: 0; bottom: 0; width: min(400px, 92vw); background: #fff; z-index: 91; box-shadow: -12px 0 32px rgba(23,43,77,.18); display: flex; flex-direction: column; font-family: var(--font); }
.dr-hd { display: flex; justify-content: space-between; align-items: flex-start; padding: 22px 22px 14px; border-bottom: 1px solid var(--border-color); }
.dr-hd h3 { font-size: 17px; font-weight: 700; color: var(--text-dark); }
.dr-hd p { font-size: 12px; color: var(--text-muted); margin-top: 4px; }
.dr-x { border: 0; background: none; font-size: 18px; color: var(--text-muted); cursor: pointer; }
.dr-body { flex: 1; overflow: auto; padding: 8px 22px 22px; }
.dr-sec { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--text-muted); margin: 18px 0 8px; display: flex; align-items: center; gap: 6px; }
.dr-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 6px; }
.dr-list li { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; border: 1px solid var(--border-color); border-radius: 10px; padding: 8px 10px; }
.dr-list li > label:first-child { flex: 1; display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; color: var(--text-dark); cursor: pointer; min-width: 0; }
.dr-list input[type=checkbox] { accent-color: var(--pr); width: 16px; height: 16px; }
.dr-mv { display: inline-flex; gap: 2px; }
.dr-mv button { border: 1px solid var(--border-color); background: #fff; border-radius: 6px; width: 28px; height: 28px; cursor: pointer; color: var(--text-dark); display: inline-flex; align-items: center; justify-content: center; }
.dr-mv button:disabled { opacity: .35; cursor: default; }
.dr-sw { width: 100%; font-size: 11.5px; color: var(--purple-text); display: flex; align-items: center; gap: 6px; padding-left: 24px; }
.dr-adv { margin-top: 16px; border: 1px dashed var(--border-color); border-radius: 10px; padding: 10px 12px; }
.dr-adv summary { font-size: 12.5px; font-weight: 700; color: var(--text-dark); cursor: pointer; }
.dr-save { display: flex; gap: 8px; }
.dr-conf { margin-top: 8px; padding: 12px; background: var(--purple-bg); border: 1px solid var(--purple-border); border-radius: 12px; }
.dr-conf .btn-primary, .dr-conf .btn-secondary { width: 100%; justify-content: center; }
.mt-2 { margin-top: 8px; }
.dr-ft { display: flex; justify-content: space-between; gap: 8px; padding: 14px 22px; border-top: 1px solid var(--border-color); }
/* Columnas de la tabla */
.vr-cols { position: relative; }
.vr-cols summary { list-style: none; }
.vr-cols summary::-webkit-details-marker { display: none; }
.vr-cols-pop { position: absolute; right: 0; top: 42px; z-index: 5; background: #fff; border: 1px solid var(--border-color); border-radius: 10px; box-shadow: var(--sh); padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; min-width: 180px; }
.vr-cols-pop label { font-size: 12.5px; display: flex; gap: 8px; align-items: center; color: var(--text-dark); }
.vr-cols-pop input { accent-color: var(--pr); }
/* Expediente */
.xp-acts { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.xp-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--border-color); margin: 20px 0 18px; overflow-x: auto; }
.xp-tab { border: 0; background: none; padding: 10px 14px; font-size: 13px; font-weight: 600; color: var(--text-muted); cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.xp-tab:hover { color: var(--prh); }
.xp-tab.on { color: var(--prh); border-bottom-color: var(--pr); }
.xp-sum { margin-left: auto; font-size: 12px; font-weight: 600; color: var(--text-muted); }
.checklist-header { display: flex; align-items: center; gap: 8px; }
.vr-cmp tr.bad td { background: var(--red-bg); color: var(--red-text); }
.vr-cmp tr.bad td:first-child { font-weight: 700; }
.xp-bar { align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 14px; }
.xp-check { font-size: 12.5px; font-weight: 600; display: inline-flex; align-items: center; gap: 6px; color: var(--text-dark); cursor: pointer; }
.xp-check input { accent-color: var(--pr); }
.tl { list-style: none; margin: 8px 0 0; padding: 0 0 0 4px; position: relative; }
.tl::before { content: ''; position: absolute; left: 56px; top: 6px; bottom: 6px; width: 2px; background: var(--border-color); }
.tl li { display: grid; grid-template-columns: 48px 1fr; gap: 22px; position: relative; padding: 0 0 18px; }
.tl li::before { content: ''; position: absolute; left: 47px; top: 5px; width: 10px; height: 10px; border-radius: 50%; background: #fff; border: 2px solid var(--text-muted); }
.tl li.in::before { background: var(--pr); border-color: var(--pr); }
.tl li.hoy::before { background: var(--pel); border-color: var(--pe); }
.tl-y { font-family: monospace; font-weight: 700; font-size: 13px; color: var(--text-dark); text-align: right; padding-right: 6px; }
.tl-c b { font-size: 13px; color: var(--text-dark); }
.tl-m { display: flex; gap: 8px; margin-top: 4px; flex-wrap: wrap; }
.tl-tipo { font-size: 11px; background: #eef2f6; color: var(--text-dark); border-radius: 6px; padding: 2px 8px; font-weight: 600; }
.tl-campus { font-size: 11px; background: var(--prl); color: var(--prh); border-radius: 6px; padding: 2px 8px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px; }
.tl-ext { font-size: 11px; color: var(--text-muted); border: 1px solid var(--border-color); border-radius: 6px; padding: 1px 8px; }
.ev-head { display: flex; align-items: center; gap: 18px; }
.ev-big { font-size: 40px; font-weight: 800; color: var(--text-dark); font-family: monospace; }
.ev-big small { font-size: 14px; color: var(--text-muted); margin-left: 4px; }
.ev-head .stars { font-size: 20px; }
.rep-prev { border: 1px solid var(--border-color); border-radius: 12px; padding: 28px; background: #fff; box-shadow: inset 0 0 0 6px #f4f7fb; }
.rep h2 { font-size: 19px; font-weight: 700; margin: 4px 0; color: var(--text-dark); }
.rep h3 { font-size: 12px; margin: 20px 0 8px; color: var(--pr); text-transform: uppercase; letter-spacing: .05em; font-weight: 700; }
.rep p { font-size: 12.5px; margin: 4px 0; color: var(--text-dark); }
.rep small { color: var(--text-muted); font-size: 11px; }
.rep-hd { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid var(--pr); padding-bottom: 12px; gap: 12px; }
.rep-tag { font-size: 10px; font-weight: 700; background: var(--yellow-bg); color: var(--yellow-text); border-radius: 6px; padding: 3px 8px; white-space: nowrap; }
.rep-kv, .rep-t { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 12px; }
.rep-kv th, .rep-t th { text-align: left; color: var(--text-muted); font-weight: 600; padding: 6px 8px; background: #f4f7fb; }
.rep-kv td, .rep-t td { padding: 6px 8px; border-bottom: 1px solid var(--border-color); color: var(--text-dark); }
.rep-t tr.bad td { color: var(--red-text); background: var(--red-bg); }
@media (max-width: 760px) { .rp-row { grid-template-columns: 1fr 70px; } .rp-track, .rp-go { grid-column: 1 / -1; } .chips-note { margin-left: 0; } }
/* Estadísticas de Reprobación */
.rs-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 16px; margin-bottom: 24px; }
.rs-kpi small { display: block; font-size: 11.5px; margin-top: 6px; color: var(--text-muted); }
.rs-kpi.rs-global { background: var(--prl); border-color: var(--prb); }
.rs-kpi.sel { border-color: var(--pr); box-shadow: 0 0 0 2px var(--prb); }
.rs-tr { display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; font-weight: 600; margin-top: 6px; }
.rs-tr.up { color: var(--red-text); } .rs-tr.down { color: var(--green-text); }
.rs-mx { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
.rs-mx th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: var(--text-muted); padding: 8px 10px; border-bottom: 1px solid var(--border-color); }
.rs-mx th.sel { color: var(--prh); }
.rs-mx td { padding: 9px 10px; border-bottom: 1px solid #eef2f6; }
.rs-mx td:last-child, .rs-mx th:last-child { background: #f8fafc; }
.rs-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 20px; }
.rs-grid .rp-row { grid-template-columns: minmax(110px, 170px) 1fr 70px; }
.rs-grid .rp-row:has(.rp-go) { grid-template-columns: minmax(110px, 170px) 1fr 70px 90px; }
.rs-row.sel { background: var(--prl); }
.rs-link { margin-left: 12px; background: none; border: 0; color: var(--pr); font-weight: 700; font-size: 12px; cursor: pointer; }

.rs-v.ok { color: var(--green-text); } .rs-v.warn { color: var(--yellow-text); } .rs-v.bad { color: var(--red-text); }

/* Burbuja flotante de personalización (disponible en todas las pestañas del módulo) */
.vr-fab { position: fixed; right: 20px; bottom: 80px; z-index: 79; display: flex; align-items: center; gap: 8px; height: 48px; padding: 0 18px 0 14px; border: 0; border-radius: 16px; background: linear-gradient(135deg, #0f766e, #0b625b); color: #fff; font: 600 14px/1.3 var(--font); box-shadow: 0 1px 3px rgba(15,118,110,.35), 0 6px 14px rgba(15,118,110,.28); cursor: pointer; }
.vr-fab .ti { font-size: 20px; }
.vr-fab:hover { background: linear-gradient(135deg, #115e59, #134e4a); }
.dr-note { display: flex; gap: 8px; align-items: flex-start; margin-top: 14px; padding: 10px 12px; background: var(--prl); border-radius: 10px; font-size: 12px; color: var(--prd); }
.dr-note .link-action { background: none; border: 0; padding: 0; color: var(--pr); font-weight: 700; cursor: pointer; font-size: 12px; }
.dr-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 12px; font-size: 12.5px; }
.dr-cols label { display: flex; align-items: center; gap: 6px; color: var(--text-dark); }
.dr-cols input { accent-color: var(--pr); }
.xp-extra { border: 1px solid var(--prb); background: #fbfefd; border-radius: 12px; padding: 18px; margin-bottom: 18px; }
.xp-extra .rp-row { grid-template-columns: minmax(160px, 280px) 1fr 80px; }
.rep-t tr.me td { font-weight: 700; background: var(--prl); }
.content-body { padding-bottom: 140px; }
.dr-ls { font-size: 11.5px; color: var(--text-muted); padding: 10px 22px 0; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.dr-ls .link-action { background: none; border: 0; padding: 0; color: var(--red-text); font-weight: 700; cursor: pointer; font-size: 11.5px; }
`;
