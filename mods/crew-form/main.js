// Dialog for the Crew panel: add, rename or retire an agent. Props: { mode, name, groups, group }.
// It runs the `crew` script and tells the panel to refresh through shared "crew.tick".

import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { exec, props, closeOverlay, theme, home, setShared, pickFolder, checking } from "herdr";

const crewBin = () => home() + "/.local/bin/crew";

export default class CrewForm extends View {
  init(_props, cx) {
    const p = props() ?? {};
    this.mode = p.mode ?? "add";
    this.old = p.name ?? "";
    this.groups = p.groups ?? [];
    this.group = p.group ?? this.groups[0] ?? "";
    this.folder = "";
    this.error = null;
    this.working = false;
    this.name = InputState.new({ value: this.mode === "rename" ? this.old : "" });
    this.owns = InputState.new({ value: "" });
    this.newGroup = InputState.new({ value: "" });  // typed = make this group and put the agent in it
    this.app = "claude";                             // the program it runs: claude, codex or grok
    for (const s of [this.name, this.owns, this.newGroup]) s.on("change", (_e, cx) => { this.error = null; cx.notify(); });
    this.name.on("submit", (_e, cx) => this.submit(cx));
    this.owns.on("submit", (_e, cx) => this.submit(cx));
    this.handle = cx.focus_handle();
    if (checking()) return;
    // Opened from the command palette there are no props: ask crew for the groups.
    if (!this.groups.length) cx.spawn(async (cx) => {
      try { this.groups = JSON.parse((await exec(crewBin(), ["status"])).stdout).groups; this.group = this.group || this.groups[0] || ""; cx.notify(); } catch (_e) {}
    });
    if (this.mode === "retire") this.handle.focus(); else this.name.focus();
  }

  close() { closeOverlay(props()?.overlay); }

  args() {
    const name = this.name.value().trim();
    if (this.mode === "retire") return ["retire", this.old];
    if (!name) return "Give it a name.";
    if (this.mode === "rename") return ["rename", this.old, name];
    if (!this.folder) return "Pick the folder it works in.";
    const owns = this.owns.value().trim();
    if (!owns) return "Say what it owns, in a few words. Other agents see this.";
    const made = this.newGroup.value().trim().toLowerCase();
    if (made && !/^[a-z0-9][a-z0-9_]*$/.test(made)) return "A group name may only use letters, digits and _.";
    return ["add", name, this.folder, owns, made || this.group, this.app];
  }

  submit(cx) {
    if (this.working) return;
    const args = this.args();
    if (typeof args === "string") { this.error = args; cx.notify(); return; }
    this.working = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const made = this.mode === "add" ? this.newGroup.value().trim().toLowerCase() : "";
        if (made && !this.groups.includes(made)) {
          const g = await exec(crewBin(), ["group", made], { timeout: 30000 });
          if (g.code !== 0) throw new Error(g.stderr.trim().replace(/^crew: /, "") || "could not make the group");
          this.groups = [...this.groups, made];
        }
        const r = await exec(crewBin(), args, { timeout: 60000 });
        if (r.code !== 0) throw new Error(r.stderr.trim().replace(/^crew: /, "") || "crew failed");
        setShared("crew.tick", Date.now());
        this.close();
      } catch (e) {
        this.error = String(e?.message ?? e);
        this.working = false;
        cx.notify();
      }
    });
  }

  render() {
    const t = theme();
    const p = props() ?? {};
    const label = (text) => div().pt(14).pb(6).text_size(11.5).text_color(t.dim).child(text);
    const field = (state) => Input.new(state).h(34).px(10).rounded(8).border_1().border_color(t.input).bg(t.background).text_size(12.8).text_color(t.foreground);
    const button = (id, text, kind, action) => h_flex().id(id).h(32).px(14).items_center().rounded(8).border_1()
      .border_color(kind === "plain" ? t.input : kind === "danger" ? t.blocked : t.solid)
      .bg(kind === "plain" ? t.raised : kind === "danger" ? t.blocked : t.solid)
      .text_color(kind === "plain" ? t.foreground : t.solid_foreground).text_size(12.5).cursor_pointer()
      .hover((s) => s.opacity(0.88)).on_click(action).child(text);

    const title = this.mode === "add" ? "New agent" : this.mode === "rename" ? `Rename ${this.old}` : `Retire ${this.old}?`;
    const root = v_flex().id("crew-form").track_focus(this.handle)
      .on_key_down((e, cx) => {
        if (e.key === "escape") { this.close(); cx.stop_propagation(); }
        else if (e.key === "enter" && this.mode === "retire") { this.submit(cx); cx.stop_propagation(); }
      })
      .w_full().min_h(0).p(18).bg(t.popover).text_color(t.foreground)
      .child(h_flex().items_center()
        .child(div().flex_1().text_size(15).font_semibold().child(title))
        .child(div().text_size(11).text_color(t.dim).child("Esc")));

    if (this.mode === "retire") {
      root.child(div().pt(12).text_size(12.5).text_color(t.muted)
        .child("It leaves the roster, its Herdr tab closes and its session ends. Its handoff file is kept in prompts/retired."));
    } else {
      root.child(label(this.mode === "rename" ? "New name" : "Name (this is what other agents message)")).child(field(this.name));
    }
    if (this.mode === "rename") {
      root.child(div().pt(6).text_size(11.5).text_color(t.dim).child("Changes its session name, tab, roster line and other agents' handoffs."));
    }
    if (this.mode === "add") {
      root.child(label("Folder"))
        .child(h_flex().gap(8).items_center()
          .child(button("cf-pick", "Choose…", "plain", (_e, cx) => cx.spawn(async (cx) => {
            const f = await pickFolder({ prompt: "Folder this agent works in" });
            if (f) { this.folder = f; this.error = null; cx.notify(); }
          })))
          .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(this.folder ? t.foreground : t.dim).child(this.folder || "none chosen")))
        .child(label("What it owns")).child(field(this.owns))
        .child(label("Group"))
        .child(h_flex().gap(6).children(this.groups.map((g) =>
          h_flex().id(`cf-g-${g}`).h(26).px(10).items_center().rounded(6).border_1().cursor_pointer()
            .border_color(g === this.group ? t.accent : t.input).bg(g === this.group ? t.selected : t.raised)
            .text_size(11.5).on_click((_e, cx) => { this.group = g; cx.notify(); }).child(g.toUpperCase()))))
        .child(label("Or a new group (type a name to make it)")).child(field(this.newGroup))
        .child(label("Program"))
        .child(h_flex().gap(6).children([["claude", "Claude Code"], ["codex", "Codex"], ["grok", "Grok"]].map(([a, text]) =>
          h_flex().id(`cf-a-${a}`).h(26).px(10).items_center().rounded(6).border_1().cursor_pointer()
            .border_color(a === this.app ? t.accent : t.input).bg(a === this.app ? t.selected : t.raised)
            .text_size(11.5).on_click((_e, cx) => { this.app = a; cx.notify(); }).child(text))));
    }
    if (this.error) root.child(div().pt(12).text_size(12).text_color(t.blocked).child(this.error));

    return root.child(h_flex().pt(18).gap(8).justify_end()
      .child(button("cf-cancel", "Cancel", "plain", () => this.close()))
      .child(button("cf-ok", this.working ? "Working…" : this.mode === "add" ? "Create and open" : this.mode === "rename" ? "Rename" : "Retire",
        this.mode === "retire" ? "danger" : "primary", (_e, cx) => this.submit(cx))));
  }
}
