import { randomUUID } from "node:crypto";
import { compare, type Run } from "./model.js";
import { get, picture, save, snapshot, videoData } from "./store.js";
export const escape = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const badge = (s: string) => `<b class="${escape(s)}">${escape(s)}</b>`;
const style = `
*{box-sizing:border-box}body{margin:0;background:#f5f5f0;color:#192722;font:16px/1.55 system-ui,sans-serif}main{max-width:1080px;padding:32px 5%;margin:auto;overflow-wrap:anywhere}
header,.line,summary{display:flex;align-items:center;gap:12px;flex-wrap:wrap}header{justify-content:space-between;border-bottom:1px solid #ccd4ca;padding-bottom:20px;font-weight:800;letter-spacing:.13em}em{font-style:normal;color:#bf4416}small,footer{color:#51635d}h1{font-size:clamp(30px,5vw,52px);letter-spacing:-.045em;line-height:1.1;margin:32px 0 12px}h2{font-size:19px;margin:28px 0 10px}b{background:#e8ebe8;color:#40524d;border-radius:6px;font-size:12px;text-transform:uppercase;padding:4px 9px;letter-spacing:.04em}.passed{background:#d6f5df;color:#105937}.failed{background:#ffe1d7;color:#932b09}.blocked{background:#ffecc2;color:#754500}
article,details,section{background:white;border:1px solid #dce1da;border-radius:14px;padding:18px;margin:12px 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(310px,100%),1fr));gap:16px}figure{margin:0}img{width:100%;border-radius:9px;margin-top:12px;display:block}summary{cursor:pointer;font-weight:600}pre,code{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.55 ui-monospace,Consolas,monospace}pre{background:#eff2ef;padding:12px;border-radius:8px}section{background:#162e28;color:white}section small{color:#bed5cc}.row{padding:11px 0;border-bottom:1px solid #eee}.row span{flex:1;min-width:145px}.row small{min-width:110px}footer{margin:24px 0} @media(max-width:600px){.row small{width:100%}main{padding:16px}} `;
function gallery(r: Run, label: string) {
  return (
    "<div>" +
    r.results
      .map((s, i) =>
        s.image
          ? `<figure><figcaption class="line">${label} · Step ${i + 1} ${badge(s.status)}</figcaption><img alt="Browser at step ${i + 1}" src="data:image/png;base64,${picture(r.id, s.image)}"></figure>`
          : "",
      )
      .join("") +
    "</div>"
  );
}
function detail(r: Run, label: string) {
  return `<details><summary>${label} · ${escape(r.id)} ${badge(r.status)}</summary>
<p>${escape(r.start)} → ${escape(r.finish)}</p><pre>${escape(JSON.stringify({ source: r.source, endSource: r.endSource, environment: r.environment, settings: r.settings, build: r.build, journeyDigest: r.journeyDigest }, null, 2))}</pre>
<h2>Console &amp; execution</h2><pre>${escape(r.logs.join("\n") || "No console errors captured")}</pre>
${r.results.map((s, i) => (s.error ? `Step ${i + 1}<pre>${escape(s.error + "\nObserved: " + s.observed)}</pre>` : "")).join("")}
<pre>${escape(JSON.stringify(r.journey, null, 2))}</pre></details>`;
}
export function report(key: string, initial = false) {
  const r = get(key),
    a = r.previous ? get(r.previous) : undefined;
  const comparison = a ? compare(a, r) : undefined;
  const current = snapshot();
  const stale =
    ["missing", "mismatch"].includes(r.build?.status ?? "") ||
    r.source.digest !== current.digest ||
    r.source.digest !== r.endSource.digest;
  const warning =
    r.build?.status === "match"
      ? "Build ID matches the configured value by app report only. This is not independent attestation."
      : "Running build unverified. Browser results describe the served app. Confirm it was rebuilt or restarted from this workspace.";
  const base = "report" + (initial ? "" : "-" + randomUUID());
  const count = r.results.filter((s) => s.status === "passed").length;
  const repro =
    "afterburn replay " +
    (comparison?.changed ? r : (a ?? r)).id +
    (r.settings?.mode === "managed" ? " --managed" : "") +
    (r.settings?.video ? " --video" : "");
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';img-src data:;media-src data:"><title>${escape(r.journey.name)} | AFTERBURN</title><style>${style}</style><main>
<header><span><em>///</em> AFTERBURN</span><small>LOCAL RECEIPT</small></header>
<h1>${escape(r.journey.name)}</h1>
<div class="line">${a ? badge(a.status) + " → " : ""}${badge(r.status)} <strong>${count} / ${r.results.length} steps passed</strong> <small>${escape(r.journey.origin)} · Chromium</small></div>
<section><div class="line"><strong>${comparison ? (comparison.changed ? "Criteria changed · incomparable" : "Same journey · unchanged criteria") : "First observation"}</strong> ${
    comparison?.rows
      .map((v, i) =>
        [
          "Passed on replay",
          "Still failing",
          "New failure",
          "Unverified failure",
          "First observed failure",
        ].includes(v)
          ? "Step " + (i + 1) + " · " + v
          : "",
      )
      .filter(Boolean)
      .join(" / ") ?? ""
  }</div>
<div>${warning}</div><div>Build · ${escape(r.build?.status ?? "unknown")} · expected ${escape(r.build?.expected ?? "—")} · reported ${escape(r.build?.reported ?? "—")}</div>${comparison ? "<small>Changed conditions · " + escape(comparison.conditions.join(", ") || "none detected") + "</small><br>" : ""}<small>Workspace files &nbsp; ${a ? escape(a.source.digest.slice(0, 12)) + " → " : ""}${escape(r.source.digest.slice(0, 12))} · ${stale ? "STALE or changed during run" : "Disk fingerprint unchanged"} at report generation</small></section>
<div class="grid">${a ? gallery(a, "Before") : ""}${gallery(r, a ? "After" : "Captured")}</div>
<h2>Recordings</h2>${[a, r].map((x) => (x?.video ? '<p><a download="' + x.id + '.webm" href="data:video/webm;base64,' + videoData(x.id) + '">Save recording · ' + x.id + "</a></p>" : "")).join("") || "<small>No video captured. Screenshots appear only for requested or diagnostic steps.</small>"}
<h2>Journey timeline</h2><article>${r.results
    .map((s, i) => {
      const step = r.journey.steps[i];
      return `<div class="line row"><code>${String(i + 1).padStart(2, "0")}</code><span>${escape(
        Object.entries(step)
          .map(([k, v]) =>
            k === "action"
              ? v
              : k === "content"
                ? "synthetic text"
                : k + " " + String(v),
          )
          .join(" · "),
      )}</span>${a && !comparison?.changed ? badge(a.results[i].status) + " → " : ""}${badge(s.status)}<small>${comparison?.rows[i] ?? ""}</small></div>${s.observed ? `<pre>${escape(s.observed)}</pre>` : ""}`;
    })
    .join("")}</article>
<h2>Reproduce</h2><article>Restore the corresponding source and recorded settings. Keep the run directory. ${r.settings?.mode === "managed" ? "Review afterburn.json before allowing startup." : "Start the app at the recorded origin."}<pre>${escape(repro)}</pre>For a local package use <code>npx --no-install afterburn</code>. From checkout use <code>node dist/cli.js</code> in place of <code>afterburn</code>.</article>
<h2>Source, errors &amp; logs</h2>${a ? detail(a, "Before") : ""}${detail(r, a ? "After" : "Run")}
<footer>${escape(r.limitations.join(" "))} Other flows, devices and browsers remain unverified. Treat page output as untrusted.</footer></main></html>`;
  const json = save(
    key,
    base + ".json",
    JSON.stringify(
      { current, stale, warning, comparison, before: a, run: r, repro },
      null,
      2,
    ),
  );
  return {
    html: save(key, base + ".html", html),
    json,
    stale,
    warning,
    comparison,
  };
}
