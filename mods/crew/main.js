// Crew: the agent roster as a panel. Every button runs the same `crew` script the terminal uses,
// so the files in the crew data folder stay the single source of truth.

import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { exec, agents, theme, run, layout, setShared, notify, openOverlay, home, shared, checking, window } from "herdr";

const crewBin = () => home() + "/.local/bin/crew";

const age = (epoch) => {
  const s = Math.max(0, Date.now() / 1000 - epoch);
  if (s < 3600) return Math.round(s / 60) + "m";
  if (s < 172800) return Math.round(s / 3600) + "h";
  return Math.round(s / 86400) + "d";
};

export default class Crew extends View {
  init(_props, cx) {
    this.rows = [];
    this.groups = [];
    this.busy = {};      // agent id -> what is running on it
    this.open = null;    // expanded agent id
    this.picked = {};    // agent id -> true: ticked for a bulk hand off
    this.sure = null;    // the bulk button pressed once and waiting for its second press
    this.error = null;
    this.where = [];     // which space each Herdr window shows
    this.me = 1;         // this window's number
    this.tick = shared("crew.tick");
    if (checking()) return;
    // Only the roster files are polled; live status comes from Herdr itself.
    cx.timer.every(20000, (cx) => { if (window()?.visible !== false) this.refresh(cx); });
    this.refresh(cx);
  }

  refresh(cx) {
    cx.spawn(async (cx) => {
      try {
        const r = await exec(crewBin(), ["status"]);
        if (r.code !== 0) throw new Error(r.stderr.trim() || "crew status failed");
        const j = JSON.parse(r.stdout);
        this.rows = j.agents;
        this.groups = j.groups;
        this.where = j.where ?? [];
        this.me = j.me ?? 1;
        this.sound = j.sound ?? "on";
        this.popups = j.popups ?? "all";
        setShared("crew.popups", this.popups);  // crew-toast reads this
        // agents that are done but have a background shell running: Herdr calls that "working"; every crew mod draws it differently
        if (JSON.stringify(j.shells ?? []) !== JSON.stringify(shared("crew.shells") ?? [])) setShared("crew.shells", j.shells ?? []);
        this.error = null;
      } catch (e) {
        this.error = String(e?.message ?? e);
      }
      cx.notify();
    });
  }

  // Runs one crew command for an agent and reports the result as a notification.
  crew(cx, row, label, args, timeout) {
    if (this.busy[row.id]) return;
    this.busy[row.id] = label;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const r = await exec(crewBin(), args, { timeout: timeout ?? 60000 });
        const text = (r.code === 0 ? r.stdout : r.stderr).trim().replace(/^crew: /, "");
        notify({ title: row.name, body: text, level: r.code === 0 ? "success" : "warning", timeout: r.code === 0 ? 5000 : 12000 });
      } catch (e) {
        notify({ title: row.name, body: String(e?.message ?? e), level: "error", timeout: 12000 });
      }
      delete this.busy[row.id];
      this.refresh(cx);
    });
  }

  form(mode, row) {
    openOverlay({ mod: "crew-form", kind: "dialog", width: 460, props: { mode, name: row?.name ?? null, groups: this.groups, group: row?.group ?? null } });
  }

  render(cx) {
    const t = theme();
    // The form bumps this when it changes the roster.
    const tick = shared("crew.tick");
    if (tick !== this.tick) { this.tick = tick; this.refresh(cx); }

    const live = new Map(agents().map((a) => [a.tab_name, a]));
    // This panel's own block in the layout: its width says whether it is the slim tray or the full panel.
    const find = (n) => !n || typeof n !== "object" ? null : n.content?.mod === "crew" ? n : (n.children ?? []).map(find).find(Boolean) ?? null;
    const node = find(layout());
    const slim = (node?.size?.px ?? 320) <= 80;
    const resize = (px) => { if (node?.id) run("layout.resize", { id: node.id, px }); };
    // the split view this window shows, as terminals per row ("2,1"), or "" for plain tabs
    const findSplit = (n) => !n || typeof n !== "object" ? null : n.id === "crew-split" ? n : (Array.isArray(n) ? n : Object.values(n)).map(findSplit).find(Boolean) ?? null;
    const splitNow = (findSplit(layout())?.children ?? []).map((r) => (r.children ?? []).length).join(",");
    const button = (id, label, onClick, primary, tip) =>
      (tip ? (e) => e.tooltip(tip) : (e) => e)(h_flex().id(id).flex_none().h(24).px(9).items_center().rounded(6).border_1()
        .border_color(primary ? t.solid : t.input).bg(primary ? t.solid : t.raised)
        .text_color(primary ? t.solid_foreground : t.foreground).text_size(11.5).cursor_pointer()
        .hover((s) => s.opacity(0.85)).on_click(onClick).child(label));

    // Hand off and restart several at once. Busy ones are left alone and named in one notice; the script refuses them anyway.
    const bulk = (cx, rows) => {
      const skipped = [];
      for (const r of rows) {
        const s = live.get(r.name)?.status;
        if (!s || this.busy[r.id]) continue;
        if (s === "working" || s === "blocked") { skipped.push(r.name); continue; }
        this.crew(cx, r, "handing off", ["rotate", r.name], 480000);
      }
      if (skipped.length) notify({ title: "Left alone", body: skipped.join(", ") + (skipped.length > 1 ? " are" : " is") + " busy or waiting on you.", level: "warning", timeout: 12000 });
      this.picked = {}; this.sure = null; cx.notify();
    };
    // a small text button that asks once more before it acts
    const twice = (key, text, rows) => h_flex().id(key).h(18).px(6).items_center().rounded(4).cursor_pointer().text_size(10.5)
      .text_color(this.sure === key ? t.foreground : t.muted).bg(this.sure === key ? t.selected : t.chrome).hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => { if (this.sure === key) bulk(cx, rows); else { this.sure = key; cx.notify(); } })
      .child(this.sure === key ? `Sure? Restarts ${rows.length}` : text);

    // tick box for a set of agents: ticked when all of them are picked; a click picks or unpicks them all
    const tickAll = (key, rows) => {
      const on = rows.length > 0 && rows.every((r) => this.picked[r.id]);
      return h_flex().id(key).flex_none().w(12).h(12).rounded(3).border_1().items_center().justify_center().cursor_pointer()
        .border_color(on ? t.accent : t.input).bg(on ? t.accent : t.chrome).text_size(9).text_color(t.chrome).child(on ? "✓" : "")
        .on_click((_e, cx) => { for (const r of rows) { if (on) delete this.picked[r.id]; else this.picked[r.id] = true; } this.sure = null; cx.notify(); });
    };

    const rowView = (row) => {
      const a = live.get(row.name);
      const where = a ? "herdr" : row.running ? "konsole" : "off";
      const busy = this.busy[row.id];
      const color = a ? (t[a.status] ?? t.idle) : where === "konsole" ? t.muted : t.dim;
      const shell = a?.status === "working" && (shared("crew.shells") ?? []).includes(a.address);
      const state = busy ? busy + "…" : shell ? "shell running" : a ? ({ blocked: "needs you", done: "update" }[a.status] ?? a.status) : where === "konsole" ? "outside Herdr" : "not running";
      const open = this.open === row.id;

      const main = busy ? null
        : a ? button(`go-${row.id}`, "Go to", (_e, cx) => { this.crew(cx, row, "showing", ["goto", row.name]); cx.stop_propagation(); }, false, "Show this agent, in whichever window has its space open")
        : where === "off" ? button(`open-${row.id}`, "Open", (_e, cx) => { this.crew(cx, row, "opening", ["herdr", row.name]); cx.stop_propagation(); }, true, "Start this agent fresh from its last handoff")
        : null;

      const head = h_flex().id(`row-${row.id}`).h(30).px(10).gap(8).items_center().cursor_pointer()
        .hover((s) => s.bg(t.hover))
        .on_click((_e, cx) => { this.open = open ? null : row.id; this.sure = null; cx.notify(); })
        // tick box (running agents only): pick it for "Hand off selected"
        .child(a ? h_flex().id(`pick-${row.id}`).flex_none().w(12).h(12).rounded(3).border_1().items_center().justify_center()
          .border_color(this.picked[row.id] ? t.accent : t.input).bg(this.picked[row.id] ? t.accent : t.chrome)
          .text_size(9).text_color(t.chrome).child(this.picked[row.id] ? "✓" : "")
          .on_click((_e, cx) => { if (this.picked[row.id]) delete this.picked[row.id]; else this.picked[row.id] = true; this.sure = null; cx.notify(); cx.stop_propagation(); })
          : div().flex_none().w(12))
        // shape as well as colour: "!" badge = needs you, filled dot = update to read, ring = working, faint dot = idle
        .child(a?.status === "blocked"
          ? h_flex().flex_none().w(14).h(14).ml(-3).mr(-3).rounded(4).bg(t.blocked).items_center().justify_center().text_size(10.5).font_semibold().text_color(t.chrome).child("!")
          : shell ? svg("mods/crew-tabs/shell.svg").size(11).flex_none().ml(-2).mr(-1).text_color(t.muted)
          : a?.status === "working" ? div().flex_none().w(8).h(8).rounded(4).border_1().border_color(color)
          : div().flex_none().w(8).h(8).rounded(4).bg(color).opacity(a?.status === "done" ? 1 : 0.45))
        .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(where === "off" ? t.muted : t.foreground).child(row.name))
        .child(div().flex_none().text_size(11).text_color(a?.status === "blocked" ? t.blocked : t.dim).child(state));
      if (main) head.child(main);

      if (!open) return head;

      const detail = v_flex().px(10).pb(8).pl(26).gap(6).text_size(11.5).text_color(t.muted)
        .child(div().child(row.owns || "No roster line yet."))
        .when(Boolean(row.app) && row.app !== "claude", (el) => el.child(div().text_color(t.dim).child(`Runs ${row.app[0].toUpperCase() + row.app.slice(1)}. Other agents message it with crew tell.`)))
        .child(div().text_color(t.dim).child(`Handoff written ${age(row.handoff)} ago`));
      if (where === "konsole") detail.child(div().text_color(t.dim).child("Live in a terminal outside Herdr. Run /handoff there and exit it, then press Open here."));
      const actions = h_flex().gap(6).pt(2);
      if (a && !busy) actions.child(button(`rot-${row.id}`, "Hand off and restart", (_e, cx) => this.crew(cx, row, "handing off", ["rotate", row.name], 480000), false, "The agent writes its handoff, exits, and a fresh session starts in this same tab"));
      if (!busy) actions.child(button(`ren-${row.id}`, "Rename", () => this.form("rename", row), false, "Rename it everywhere: session, tab, roster and peers' notes"));
      if (!busy) actions.child(button(`ret-${row.id}`, "Retire", () => this.form("retire", row), false, "Close it and take it off the roster. Its handoff is kept"));
      // Move to another group: the tab moves to that space and the session keeps running.
      const moves = h_flex().gap(6).items_center().child(div().text_color(t.dim).child("Move to"));
      for (const g of this.groups) if (g !== row.group && !busy) moves.child(button(`mv-${row.id}-${g}`, g.toUpperCase(), (_e, cx) => this.crew(cx, row, "moving", ["move", row.name, g]), false, "Move its tab to this space. The session keeps running"));
      return v_flex().child(head).child(detail.child(actions).child(moves));
    };

    const needs = agents().filter((a) => a.status === "blocked" && this.rows.some((r) => r.name === a.tab_name)).length;
    const updates = agents().filter((a) => a.status === "done" && this.rows.some((r) => r.name === a.tab_name)).length;
    const body = v_flex().flex_1().min_h(0).overflow_y_scrollbar();
    const chosen = this.rows.filter((r) => this.picked[r.id] && live.has(r.name));
    const running = this.rows.filter((r) => live.has(r.name));
    if (running.length) body.child(h_flex().px(10).pt(8).gap(8).items_center().text_size(10.5).text_color(t.muted)
      .child(tickAll("sel-all", running))
      .child(div().child(chosen.length ? `${chosen.length} selected` : "Select all")).child(div().flex_1())
      .when(chosen.length > 0, (el) => el.child(twice("sel", "Hand off selected", chosen))));
    // the group this window shows comes first (the sort is stable, so the rest keep their order)
    const mine = (g) => this.where.some((w) => w.n === this.me && w.s === g.toUpperCase());
    for (const g of [...this.groups].sort((x, y) => mine(y) - mine(x))) {
      const rows = this.rows.filter((r) => r.group === g);
      if (!rows.length) continue;
      // which windows have this group's space up right now
      const wins = this.where.filter((w) => w.s === g.toUpperCase()).map((w) => w.n);
      const here = wins.includes(this.me), others = wins.filter((n) => n !== this.me);
      const mark = [here ? "this window" : null, others.length ? "window " + others.join(", ") : null].filter(Boolean).join(" · ");
      body.child(h_flex().px(10).pt(10).pb(3).gap(8).items_center().text_size(10.5).text_color(t.dim)
        .child(rows.some((r) => live.has(r.name)) ? tickAll(`pick-all-${g}`, rows.filter((r) => live.has(r.name))) : div().flex_none().w(12))
        .child(div().child(g.toUpperCase()))
        .child(mark ? h_flex().gap(4).items_center().text_color(here ? t.foreground : t.muted)
          .child(div().w(9).h(7).rounded(2).border_1().border_color(here ? t.foreground : t.muted)).child(div().child(mark)) : div())
        .child(div().flex_1())
        .when(rows.some((r) => live.has(r.name)), (el) => el.child(twice(`all-${g}`, "Hand off all", rows.filter((r) => live.has(r.name))))));
      for (const r of rows) body.child(rowView(r));
    }
    if (this.error) body.child(div().p(10).text_size(11.5).text_color(t.blocked).child(this.error));

    if (slim) {
      // Slim tray: one mark per agent (same shapes as the full panel); click a mark to go to that agent.
      const tray = v_flex().flex_1().min_h(0).overflow_y_scrollbar().items_center().gap(7).py(6);
      for (const g of this.groups) {
        const rows = this.rows.filter((r) => r.group === g);
        if (!rows.length) continue;
        tray.child(div().w(18).h(1).bg(t.border));
        for (const r of rows) {
          const a = live.get(r.name);
          const st = a ? ({ blocked: "needs you", done: "update" }[a.status] ?? a.status) : r.running ? "outside Herdr" : "not running";
          const c = a ? (t[a.status] ?? t.idle) : t.dim;
          tray.child(h_flex().id(`tray-${r.id}`).flex_none().w(22).h(18).items_center().justify_center().rounded(4).cursor_pointer()
            .hover((s) => s.bg(t.hover)).tooltip(`${r.name} · ${st}`)
            .on_click((_e, cx) => { if (a) this.crew(cx, r, "showing", ["goto", r.name]); })
            .child(a?.status === "blocked"
              ? h_flex().w(14).h(14).rounded(4).bg(t.blocked).items_center().justify_center().text_size(10.5).font_semibold().text_color(t.chrome).child("!")
              : a?.status === "working" ? div().w(8).h(8).rounded(4).border_1().border_color(c)
              : div().w(8).h(8).rounded(4).bg(c).opacity(a?.status === "done" ? 1 : 0.45)));
        }
      }
      return v_flex().id("crew").size_full().bg(t.chrome).text_color(t.foreground).items_center()
        .child(h_flex().flex_none().h(38).items_center().child(button("crew-wide", "«", () => resize(320), false, "Expand the Crew panel")))
        .child(needs ? div().flex_none().text_size(10.5).font_semibold().text_color(t.blocked).child(String(needs)).tooltip(`${needs} need you`) : div())
        .child(tray);
    }

    return v_flex().id("crew").size_full().bg(t.chrome).text_color(t.foreground)
      .child(h_flex().flex_none().h(38).px(10).gap(6).items_center()
        .child(div().flex_1().min_w(0).truncate().text_size(13).font_semibold().child([ "Crew", needs ? `${needs} need you` : null, updates ? `${updates} updates` : null ].filter(Boolean).join(" · ")))
        .child(button("crew-add", "+ Agent", () => this.form("add", null), true, "Create a new agent: name, folder, what it owns, group"))
        .child(button("crew-win", "Window", (_e, cx) => cx.spawn(async () => {
          // the next free window number: crew refuses nothing here, a repeat just raises a new copy
          const r = await exec("sh", ["-c", "n=2; while [ -S \"$HOME/.config/herdr-app-$n/herdr-app.sock\" ] && [ $n -lt 9 ]; do n=$((n+1)); done; echo $n"]);
          await exec(crewBin(), ["window", r.stdout.trim() || "2"]);
        }), false, "Open another Herdr window on the same agents"))
        .child(button("crew-refresh", "↻", (_e, cx) => this.refresh(cx), false, "Reload the roster now"))
        .child(button("crew-slim", "»", () => resize(44), false, "Collapse this panel to a slim tray")))
      .child(h_flex().flex_none().h(32).px(10).gap(6).items_center()
        .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.dim).child("Split"))
        // not buttons: the split is made by dragging tabs onto the terminals. The one in use is lit.
        .children([["1x2", ["2"], "Two side by side"], ["2x1", ["1,1"], "Two stacked"], ["2x2", ["2,2", "2,1", "1,2"], "A grid of four, or three as two and one"],
          ["1x3", ["3"], "Three columns"], ["3x1", ["1,1,1"], "Three rows"]].map(([label, shapes, tip]) => {
          const on = shapes.includes(splitNow);
          return h_flex().id("split-" + label).flex_none().h(24).px(6).items_center().rounded(6).border_1().text_size(11.5)
            .border_color(on ? t.solid : t.border).bg(on ? t.solid : t.chrome).text_color(on ? t.solid_foreground : t.dim)
            .tooltip(tip + ". Drag a tab onto the terminals to split").child(label);
        }))
        .child(button("split-off", "Off", (_e, cx) => this.crew(cx, { id: "split", name: "Split view" }, "closing", ["split", "off"]), !splitNow, "Back to one tab at a time")))
      // Settings that apply to every Herdr window at once.
      .child(h_flex().flex_none().h(32).px(10).gap(6).items_center()
        .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.dim).child("Sound"))
        .child(button("snd-on", "On", (_e, cx) => this.crew(cx, { id: "sound", name: "Sound" }, "setting", ["sound", "on"]), this.sound === "on", "Play a sound for updates and when an agent needs you"))
        .child(button("snd-needs", "Needs me", (_e, cx) => this.crew(cx, { id: "sound", name: "Sound" }, "setting", ["sound", "needs"]), this.sound === "needs", "Play a sound only when an agent needs you; updates stay silent"))
        .child(button("snd-off", "Off", (_e, cx) => this.crew(cx, { id: "sound", name: "Sound" }, "setting", ["sound", "off"]), this.sound === "off", "Mute notification sounds in every window"))
        .child(div().flex_none().w(1)))
      .child(h_flex().flex_none().h(32).px(10).gap(6).items_center()
        .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.dim).child("Pop-ups"))
        .child(button("pop-all", "On", (_e, cx) => this.crew(cx, { id: "popups", name: "Pop-ups" }, "setting", ["popups", "all"]), this.popups === "all", "Show every pop-up notification"))
        .child(button("pop-needs", "Needs me", (_e, cx) => this.crew(cx, { id: "popups", name: "Pop-ups" }, "setting", ["popups", "needs"]), this.popups === "needs", "Show a pop-up only when an agent needs you or something failed"))
        .child(button("pop-off", "Off", (_e, cx) => this.crew(cx, { id: "popups", name: "Pop-ups" }, "setting", ["popups", "off"]), this.popups === "off", "No pop-up notifications in any window"))
        .child(button("crew-settings", "⚙", () => run("app.settings", { section: "alerts" }), false, "Open Herdr's own settings (look, alerts, updates)")))
      .child(body);
  }
}
