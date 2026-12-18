// The little "Copied" pill crew-tabs opens at the pointer when a mouse selection is copied; it closes itself.

import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { props, closeOverlay, theme, checking } from "herdr";

export default class Copied extends View {
  init(_props, cx) {
    if (!checking()) cx.timer.after(900, () => closeOverlay(props().overlay));
  }
  render() {
    const t = theme();
    return h_flex().size_full().items_center().justify_center().gap(5).rounded(6)
      .bg(t.raised).border_1().border_color(t.border)
      .child(div().text_size(11).text_color(t.done).child("✓"))
      .child(div().text_size(11).text_color(t.foreground).child("Copied"));
  }
}
