// crew: the tab that follows the pointer while it is dragged. crew-tabs opens this as a frameless window over the
// whole Herdr window (a mod cannot draw outside its own box) and closes it on release. It covers the rows beneath,
// so crew-side finds the drop target from window-level pointer events, not hover.
import { View, div, svg, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { closeOverlay, props, shared, theme } from "herdr";

export default class Ghost extends View {
  render() {
    const t = theme(), p = props() ?? {};
    const at = this.at ?? p.at;
    return div().id("crew-ghost").size_full()
      .on_window_mouse_move((e, cx) => {
        if (e.pressed_button !== "left" || !shared("crew.drag")) { if (p.overlay) closeOverlay(p.overlay); return; }
        this.at = { x: e.position.x - e.bounds.x, y: e.position.y - e.bounds.y };
        cx.notify();
      })
      .when(Boolean(at), el => el.child(h_flex().absolute().left(at.x + 12).top(at.y + 8).h(32).px(12).gap(7).items_center().flex_none()
        .rounded(9).bg(t.background).border_1().border_color(t.accent).shadow_lg().opacity(0.95)
        .text_size(12.5).font_medium().text_color(t.foreground)
        .when(Boolean(p.icon), chip => chip.child(p.tint ? svg(p.icon).size(14).text_color(t.foreground) : image(p.icon).size(14)))
        .child(div().max_w(200).truncate().child(p.name ?? "Tab"))));
  }
}
