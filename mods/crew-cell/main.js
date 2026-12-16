// crew: the name strip above each terminal in the split view (the tab bar is folded away while it is on).
import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { agents, closeOverlay, exec, home, notify, openOverlay, props, setShared, shared, theme } from "herdr";

export default class Cell extends View {
  // let go: move this terminal to where the shadow was
  drop() {
    if (!this.dragging) return;
    this.dragging = false;
    if (this.ghost) { closeOverlay(this.ghost); this.ghost = null; }
    const where = shared("crew.drop"), terminal = props()?.terminal, area = shared("crew.area");
    setShared("crew.drop", null); setShared("crew.drag", null);
    // let go on the tab bar (above the terminals): back to being a tab
    if (!where && area && this.last && this.last.y < area.y) exec(home() + "/.local/bin/crew", ["undock", terminal]);
    else if (where) exec(home() + "/.local/bin/crew", ["dock", terminal, where]).then((r) => {
      if (r.code !== 0) notify({ title: "Split view", body: r.stderr.trim().replace(/^crew: /, ""), level: "warning", timeout: 8000 });
    });
  }
  render() {
    const t = theme(), p = props() ?? {};
    const a = agents().find((a) => a.address === p.terminal);
    const shell = a?.status === "working" && (shared("crew.shells") ?? []).includes(a.address);  // done, a background shell still runs
    const state = shell ? "shell running" : a ? ({ blocked: "needs you", done: "update" }[a.status] ?? a.status) : null;
    const name = a?.tab_name ?? p.name ?? p.terminal ?? "";
    return h_flex().id("crew-cell").size_full().px(10).gap(7).items_center().bg(t.chrome).text_size(12)
      .when(shared("crew.drag")?.term === p.terminal, (el) => el.opacity(0.45))
      // drag the strip to another slot: same shadow and drop as a tab dragged in
      .on_mouse_down("left", () => { this.pressed = true; })
      .on_window_mouse_move((e) => {
        if (e.pressed_button !== "left") { this.pressed = false; this.drop(); return; }
        this.last = e.position;
        const l = e.local_position, out = l.x < 0 || l.y < 0 || l.x > e.bounds.width || l.y > e.bounds.height;
        if (this.pressed && !this.dragging && out) {
          this.dragging = true; this.pressed = false;
          setShared("crew.drag", { term: p.terminal });
          this.ghost = openOverlay({ mod: "crew-ghost", kind: "window", frame: "none", width: 1, height: 1, at: { x: 0, y: 0 }, props: { moving: p.terminal, name, at: e.position } });
        }
      })
      .on_window_mouse_up("left", (e) => { this.last = e.position; this.drop(); })
      .child(shell ? svg("mods/crew-tabs/shell.svg").size(11).flex_none().text_color(t.muted) : div().flex_none().w(8).h(8).rounded(4).bg(a ? (t[a.status] ?? t.idle) : t.dim))
      .child(div().flex_1().min_w(0).truncate().font_medium().text_color(t.foreground).child(name))
      .when(Boolean(state), (el) => el.child(div().flex_none().text_size(11).text_color(a.status === "blocked" ? t.blocked : t.dim).child(state)))
      .child(div().id("crew-cell-x").flex_none().px(5).rounded(4).text_color(t.dim).hover((s) => s.bg(t.hover).text_color(t.foreground))
        .tooltip("Take this one out of the split view").on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click(() => { exec(home() + "/.local/bin/crew", ["undock", p.terminal]); })
        .child("×"));
  }
}
