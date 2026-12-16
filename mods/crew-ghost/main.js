// crew: the tab that follows the pointer while it is dragged. crew-tabs opens this as a frameless window over the
// whole Herdr window (a mod cannot draw outside its own box) and closes it on release. It covers the rows beneath,
// so crew-side finds the drop target from window-level pointer events, not hover.
import { View, div, svg, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { closeOverlay, layout, props, setShared, shared, theme } from "herdr";

// crew: where a tab let go at (u, v) (0..1 across and down the terminal area) would land in the split view.
// `rows` is how many terminals each row holds now ([1] when the window shows plain tabs).
// Layouts that exist: 2 side by side, 2 stacked, 3 columns, 3 rows, 2 and 1, 2 by 2. Returns { where, box } or null (no room there).
// where: "r:<index>" = a new row there, "c:<row>:<position>" = into that row. box = the space it will take, 0..1 of the area.
export function landing(rows, u, v) {
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;
  const R = rows.length;
  const canRow = (R === 1 && rows[0] <= 2) || (R === 2 && rows[0] === 1 && rows[1] === 1);  // a row of 2 gets one above/below; 1+1 grows to 3 rows
  const canInto = (i) => (rows[i] === 1 && R <= 2) || (R === 1 && rows[0] === 2);             // 1 -> 2 beside it; a lone row of 2 -> 3 columns
  const newRow = (i) => ({ where: "r:" + i, box: { x: 0, y: i / (R + 1), w: 1, h: 1 / (R + 1) } });
  const into = (i) => { const n = rows[i] + 1, j = Math.min(n - 1, Math.floor(u * n)); return { where: `c:${i}:${j}`, box: { x: j / n, y: i / R, w: 1 / n, h: 1 / R } }; };
  if (canRow && R === 1 && (v < 0.25 || v > 0.75)) return newRow(v < 0.5 ? 0 : 1);
  if (canRow && R === 2) { if (v < 0.15) return newRow(0); if (v > 0.85) return newRow(2); if (Math.abs(v - 0.5) < 0.1) return newRow(1); }
  const i = Math.min(R - 1, Math.floor(v * R));
  if (canInto(i)) return into(i);
  if (R === 2 && canInto(1 - i)) return into(1 - i);
  return canRow ? newRow(v < 0.5 ? 0 : R) : null;
}
// self-check (runs once at load)
{
  const w = (r, u, v) => landing(r, u, v)?.where ?? null;
  if (w([1], 0.2, 0.5) !== "c:0:0" || w([1], 0.5, 0.9) !== "r:1" || w([2], 0.5, 0.5) !== "c:0:1" || w([2], 0.5, 0.9) !== "r:1"
    || w([1, 1], 0.9, 0.3) !== "c:0:1" || w([1, 1], 0.5, 0.5) !== "r:1" || w([2, 1], 0.9, 0.1) !== "c:1:1"
    || w([3], 0.5, 0.5) !== null || w([1, 1, 1], 0.5, 0.5) !== null || w([2, 2], 0.5, 0.5) !== null) throw new Error("crew-ghost: landing() is wrong");
}

// how many terminals each row of the split view holds now, leaving out the one being moved
const splitRows = (moving) => {
  const find = (n) => !n || typeof n !== "object" ? null : n.id === "crew-split" ? n : (Array.isArray(n) ? n : Object.values(n)).map(find).find(Boolean) ?? null;
  return (find(layout())?.children ?? []).map((r) => (r.children ?? []).filter((c) => c.id !== "crew-split-c" + moving).length).filter(Boolean);
};

export default class Ghost extends View {
  render() {
    const t = theme(), p = props() ?? {};
    const at = this.at ?? p.at;
    return div().id("crew-ghost").size_full()
      .on_window_mouse_move((e, cx) => {
        if (e.pressed_button !== "left" || !shared("crew.drag")) { if (p.overlay) closeOverlay(p.overlay); return; }
        this.at = { x: e.position.x - e.bounds.x, y: e.position.y - e.bounds.y };
        // the terminal area: under the tab bar, as wide as it, down to the window's bottom margin
        // shortcut: assumes equal cells and no Files/Changes panel beside the terminals; read real pane bounds if Herdr exposes them
        const area = p.area ?? shared("crew.area");
        const A = area && { x: area.x - e.bounds.x, y: area.y - e.bounds.y, w: area.w, h: e.bounds.height - (area.y - e.bounds.y) - 8 };
        const rows = splitRows(p.moving);
        const land = A ? landing(rows.length ? rows : [1], (this.at.x - A.x) / A.w, (this.at.y - A.y) / A.h) : null;
        this.box = land && { x: A.x + land.box.x * A.w, y: A.y + land.box.y * A.h, w: land.box.w * A.w, h: land.box.h * A.h };
        if ((land?.where ?? null) !== (shared("crew.drop") ?? null)) setShared("crew.drop", land?.where ?? null);  // crew-tabs reads it on release
        cx.notify();
      })
      .when(Boolean(this.box), el => el.child(div().absolute().left(this.box.x + 4).top(this.box.y + 4).w(this.box.w - 8).h(this.box.h - 8)
        .rounded(10).bg(t.accent).opacity(0.16).border_1().border_color(t.accent)))
      .when(Boolean(at), el => el.child(h_flex().absolute().left(at.x + 12).top(at.y + 8).h(32).px(12).gap(7).items_center().flex_none()
        .rounded(9).bg(t.background).border_1().border_color(t.accent).shadow_lg().opacity(0.95)
        .text_size(12.5).font_medium().text_color(t.foreground)
        .when(Boolean(p.icon), chip => chip.child(p.tint ? svg(p.icon).size(14).text_color(t.foreground) : image(p.icon).size(14)))
        .child(div().max_w(200).truncate().child(p.name ?? "Tab"))));
  }
}
