import React, { act } from "react";
function focus(element: HTMLElement) {
  act(() => element.focus());
}
import { JSDOM } from "jsdom";
import test, { before, afterEach } from "node:test";
import assert from "node:assert/strict";
let ui: typeof import("../components/ui");
let render: typeof import("@testing-library/react").render;
let cleanup: typeof import("@testing-library/react").cleanup;
let screen: typeof import("@testing-library/react").screen;
let waitFor: typeof import("@testing-library/react").waitFor;
let userEvent: typeof import("@testing-library/user-event").default;
before(async () => {
  const dom = new JSDOM(
    '<!doctype html><html lang="en"><head><title>MoneyTrack UI</title></head><body></body></html>',
    { url: "http://localhost:3000", pretendToBeVisual: true },
  );
  const win = dom.window;
  Object.defineProperty(win.HTMLCanvasElement.prototype, "getContext", {
    configurable: true,
    value: () => null,
  });
  for (const key of [
    "window",
    "document",
    "HTMLElement",
    "HTMLInputElement",
    "HTMLFormElement",
    "HTMLOptionElement",
    "HTMLButtonElement",
    "HTMLSelectElement",
    "HTMLTextAreaElement",
    "SVGElement",
    "Element",
    "Node",
    "NodeFilter",
    "DocumentFragment",
    "MutationObserver",
    "Event",
    "MouseEvent",
    "KeyboardEvent",
    "FocusEvent",
    "CustomEvent",
    "localStorage",
  ])
    Object.defineProperty(globalThis, key, {
      configurable: true,
      value: key === "window" ? win : (win as any)[key],
    });
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: win.navigator,
  });
  Object.assign(globalThis, {
    getComputedStyle: win.getComputedStyle.bind(win),
    requestAnimationFrame: win.requestAnimationFrame.bind(win),
    cancelAnimationFrame: win.cancelAnimationFrame.bind(win),
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  win.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {
      return false;
    },
  });
  class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.assign(globalThis, { ResizeObserver: ResizeObserverMock });
  Object.assign(win, {
    ResizeObserver: ResizeObserverMock,
    PointerEvent: win.MouseEvent,
  });
  for (const key of ["scrollIntoView", "setPointerCapture", "releasePointerCapture"])
    Object.defineProperty(win.HTMLElement.prototype, key, {
      configurable: true,
      value: () => {},
    });
  Object.defineProperty(win.HTMLElement.prototype, "hasPointerCapture", {
    configurable: true,
    value: () => false,
  });
  const library = await import("@testing-library/react");
  ({ render, cleanup, screen, waitFor } = library);
  userEvent = (await import("@testing-library/user-event")).default;
  ui = await import("../components/ui");
});
afterEach(() => cleanup());
test("form controls retain names, errors, mixed state and native keyboard behavior", async () => {
  const user = userEvent.setup();
  const { Button, Input, Label, Textarea, Checkbox, Switch, RadioGroup, Radio } = ui;
  render(
    <main>
      <Label htmlFor="name">Name</Label>
      <Input id="name" aria-invalid aria-describedby="error" />
      <p id="error">Enter a name.</p>
      <Label htmlFor="note">Note</Label>
      <Textarea id="note" />
      <div>
        <Checkbox id="check" defaultChecked="indeterminate" />
        <Label htmlFor="check">Include</Label>
      </div>
      <div>
        <Switch id="switch" />
        <Label htmlFor="switch">Email</Label>
      </div>
      <RadioGroup aria-label="Account type" defaultValue="cash">
        <Radio value="cash" aria-label="Cash" />
        <Radio value="bank" aria-label="Bank" />
      </RadioGroup>
      <Button loading>Saving</Button>
      <Button disabled>Disabled</Button>
    </main>,
  );
  assert.equal(screen.getByLabelText("Name").getAttribute("aria-invalid"), "true");
  const checkbox = screen.getByRole("checkbox", { name: "Include" });
  assert.equal(checkbox.getAttribute("aria-checked"), "mixed");
  focus(checkbox);
  await user.keyboard(" ");
  assert.equal(checkbox.getAttribute("aria-checked"), "true");
  const toggle = screen.getByRole("switch", { name: "Email" });
  focus(toggle);
  await user.keyboard(" ");
  assert.equal(toggle.getAttribute("aria-checked"), "true");
  focus(screen.getByRole("radio", { name: "Cash" }));
  await user.keyboard("{ArrowRight>}");
  await waitFor(() =>
    assert.equal(screen.getByRole("radio", { name: "Bank" }).getAttribute("aria-checked"), "true"),
  );
  await user.keyboard("{/ArrowRight}");
  assert.equal(
    (screen.getByRole("button", { name: "Saving" }) as HTMLButtonElement).disabled,
    true,
  );
  assert.equal(screen.getByRole("button", { name: "Saving" }).getAttribute("aria-busy"), "true");
});
test("disabled asChild buttons cannot activate a link with pointer or keyboard", async () => {
  const user = userEvent.setup();
  let clicks = 0;
  render(
    <ui.Button asChild disabled onClick={() => clicks++}>
      <a href="#target" onClick={() => clicks++}>
        Blocked link
      </a>
    </ui.Button>,
  );
  const link = screen.getByRole("link", { name: "Blocked link" });
  assert.equal(link.getAttribute("aria-disabled"), "true");
  assert.equal(link.getAttribute("tabindex"), "-1");
  await user.click(link);
  focus(link);
  await user.keyboard("{Enter}");
  assert.equal(clicks, 0);
});
test("tabs and accordion expose selected/expanded state through keyboard navigation", async () => {
  const user = userEvent.setup();
  render(
    <main>
      <ui.Tabs defaultValue="a">
        <ui.TabsList aria-label="Types">
          <ui.TabsTrigger value="a">Income</ui.TabsTrigger>
          <ui.TabsTrigger value="b">Expense</ui.TabsTrigger>
        </ui.TabsList>
        <ui.TabsContent value="a">Income panel</ui.TabsContent>
        <ui.TabsContent value="b">Expense panel</ui.TabsContent>
      </ui.Tabs>
      <ui.Accordion type="single" collapsible>
        <ui.AccordionItem value="help">
          <ui.AccordionTrigger>Help</ui.AccordionTrigger>
          <ui.AccordionContent>Keyboard help</ui.AccordionContent>
        </ui.AccordionItem>
      </ui.Accordion>
    </main>,
  );
  focus(screen.getByRole("tab", { name: "Income" }));
  await user.keyboard("{ArrowRight}");
  await waitFor(() =>
    assert.equal(
      screen.getByRole("tab", { name: "Expense" }).getAttribute("aria-selected"),
      "true",
    ),
  );
  assert.ok(screen.getByRole("tabpanel", { name: "Expense" }));
  const help = screen.getByRole("button", { name: "Help" });
  focus(help);
  await user.keyboard("{Enter}");
  assert.equal(help.getAttribute("aria-expanded"), "true");
  assert.ok(screen.getByText("Keyboard help"));
});
test("modal traps focus, has a name/description, closes on Escape and restores focus", async () => {
  const user = userEvent.setup();
  render(
    <main>
      <ui.Modal>
        <ui.ModalTrigger asChild>
          <ui.Button>Open modal</ui.Button>
        </ui.ModalTrigger>
        <ui.ModalContent>
          <ui.ModalHeader>
            <ui.ModalTitle>Edit example</ui.ModalTitle>
            <ui.ModalDescription>Example only.</ui.ModalDescription>
          </ui.ModalHeader>
          <ui.Label htmlFor="modal-name">Example name</ui.Label>
          <ui.Input id="modal-name" />
          <ui.Button>Save</ui.Button>
        </ui.ModalContent>
      </ui.Modal>
    </main>,
  );
  const trigger = screen.getByRole("button", { name: "Open modal" });
  await user.click(trigger);
  const dialog = screen.getByRole("dialog", { name: "Edit example" });
  assert.ok(dialog.getAttribute("aria-describedby"));
  assert.equal(document.activeElement, screen.getByLabelText("Example name"));
  for (let i = 0; i < 6; i++) {
    await user.tab();
    assert.ok(dialog.contains(document.activeElement));
  }
  await user.keyboard("{Escape}");
  await waitFor(() => assert.equal(screen.queryByRole("dialog"), null));
  assert.equal(document.activeElement, trigger);
});
test("drawer uses modal focus handling and restores its trigger on close", async () => {
  const user = userEvent.setup();
  render(
    <main>
      <ui.Drawer>
        <ui.DrawerTrigger asChild>
          <ui.Button>Open drawer</ui.Button>
        </ui.DrawerTrigger>
        <ui.DrawerContent side="bottom">
          <ui.DrawerHeader>
            <ui.DrawerTitle>Account details</ui.DrawerTitle>
            <ui.DrawerDescription>Example account panel.</ui.DrawerDescription>
          </ui.DrawerHeader>
          <ui.Button>Done</ui.Button>
        </ui.DrawerContent>
      </ui.Drawer>
    </main>,
  );
  const trigger = screen.getByRole("button", { name: "Open drawer" });
  await user.click(trigger);
  assert.ok(
    screen.getByRole("dialog", { name: "Account details" }).contains(document.activeElement),
  );
  await user.keyboard("{Escape}");
  assert.equal(document.activeElement, trigger);
});
test("select supports keyboard opening, option navigation and selection", async () => {
  const user = userEvent.setup();
  function Example() {
    const [value, setValue] = React.useState("MMK");
    return (
      <main>
        <ui.Label htmlFor="currency">Currency</ui.Label>
        <ui.Select value={value} onValueChange={setValue}>
          <ui.SelectTrigger id="currency">
            <ui.SelectValue />
          </ui.SelectTrigger>
          <ui.SelectContent>
            <ui.SelectItem value="MMK">MMK</ui.SelectItem>
            <ui.SelectItem value="USD">USD</ui.SelectItem>
          </ui.SelectContent>
        </ui.Select>
      </main>
    );
  }
  render(<Example />);
  focus(screen.getByRole("combobox", { name: "Currency" }));
  await user.keyboard(" ");
  assert.ok(screen.getByRole("listbox"));
  await user.keyboard("{ArrowDown}{Enter}");
  assert.equal(screen.getByRole("combobox", { name: "Currency" }).textContent, "USD");
});
test("popover and tooltip are dismissible with Escape and keyboard accessible", async () => {
  const user = userEvent.setup();
  render(
    <main>
      <ui.Popover>
        <ui.PopoverTrigger asChild>
          <ui.Button>Details</ui.Button>
        </ui.PopoverTrigger>
        <ui.PopoverContent aria-label="Details">
          <ui.Label htmlFor="popover-note">Note</ui.Label>
          <ui.Input id="popover-note" />
        </ui.PopoverContent>
      </ui.Popover>
      <ui.TooltipProvider delayDuration={0}>
        <ui.Tooltip>
          <ui.TooltipTrigger asChild>
            <ui.Button>Information</ui.Button>
          </ui.TooltipTrigger>
          <ui.TooltipContent>More information</ui.TooltipContent>
        </ui.Tooltip>
      </ui.TooltipProvider>
    </main>,
  );
  const trigger = screen.getByRole("button", { name: "Details" });
  focus(trigger);
  await user.keyboard("{Enter}");
  assert.equal(document.activeElement, screen.getByLabelText("Note"));
  await user.keyboard("{Escape}");
  assert.equal(document.activeElement, trigger);
  await user.tab();
  assert.ok(await screen.findByRole("tooltip"));
  await user.keyboard("{Escape}");
  await waitFor(() => assert.equal(screen.queryByRole("tooltip"), null));
});
test("date picker supports calendar arrows, min/max dates, week start and focus return", async () => {
  const user = userEvent.setup();
  function Example() {
    const [value, setValue] = React.useState("2026-11-29");
    return (
      <main>
        <ui.DatePicker
          id="date"
          label="Date"
          value={value}
          onChange={setValue}
          min="2026-11-01"
          max="2026-11-30"
          firstDayOfWeek={1}
        />
      </main>
    );
  }
  render(<Example />);
  const trigger = screen.getByRole("button", { name: "Date — Open calendar" });
  await user.click(trigger);
  assert.equal(screen.getByRole("grid").querySelector("th")?.textContent, "Mon");
  assert.ok((document.activeElement?.getAttribute("aria-label") ?? "").includes("November 29"));
  await user.keyboard("{ArrowRight}{Enter}");
  assert.equal((screen.getByLabelText("Date") as HTMLInputElement).value, "2026-11-30");
  assert.equal(document.activeElement, trigger);
});
test("progress forwards its range and handles clamping and indeterminate states", () => {
  const { rerender } = render(<ui.Progress label="Savings goal" value={25} max={50} />);
  let bar = screen.getByRole("progressbar", { name: "Savings goal" });
  assert.equal(bar.getAttribute("aria-valuenow"), "25");
  assert.equal(bar.getAttribute("aria-valuemax"), "50");
  rerender(<ui.Progress label="Savings goal" value={120} />);
  bar = screen.getByRole("progressbar");
  assert.equal(bar.getAttribute("aria-valuenow"), "100");
  rerender(<ui.Progress label="Savings goal" value={null} />);
  assert.equal(screen.getByRole("progressbar").hasAttribute("aria-valuenow"), false);
});
test("pagination disables endpoints and marks the selected page", async () => {
  const user = userEvent.setup();
  function Example() {
    const [page, setPage] = React.useState(1);
    return <ui.PagePagination page={page} totalPages={10} onPageChange={setPage} />;
  }
  render(<Example />);
  assert.equal(
    (screen.getByRole("button", { name: "Previous page" }) as HTMLButtonElement).disabled,
    true,
  );
  await user.click(screen.getByRole("button", { name: "Next page" }));
  assert.equal(screen.getByRole("button", { name: "Page 2" }).getAttribute("aria-current"), "page");
});
test("toasts show a named dismiss control and close without leaving a visible record", async () => {
  const user = userEvent.setup();
  function Example() {
    const { toast } = ui.useToast();
    return (
      <ui.Button onClick={() => toast({ title: "Saved example", variant: "success" })}>
        Save
      </ui.Button>
    );
  }
  render(
    <ui.ToasterProvider>
      <main>
        <Example />
      </main>
    </ui.ToasterProvider>,
  );
  await user.click(screen.getByRole("button", { name: "Save" }));
  assert.ok(await screen.findByText("Saved example"));
  await user.click(
    screen.getByRole("button", {
      name: "Close notification / အသိပေးချက် ပိတ်ရန်",
    }),
  );
  await waitFor(() => assert.equal(screen.queryByText("Saved example"), null));
});
test("component playground has no axe structural/ARIA violations in the DOM fixture", async () => {
  const { UIProviders } = await import("../components/ui/providers");
  const { DesignSystemShowcase } = await import("../components/ui/showcase");
  const axe = (await import("axe-core")).default;
  render(
    <UIProviders>
      <DesignSystemShowcase />
    </UIProviders>,
  );
  const result = await axe.run(document.body, {
    rules: { "color-contrast": { enabled: false } },
  });
  assert.deepEqual(
    result.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      nodes: v.nodes.map((n) => n.target),
    })),
    [],
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Open popover" }));
  assert.ok(screen.getByRole("dialog", { name: "More information" }));
  const openResult = await axe.run(document.body, {
    rules: { "color-contrast": { enabled: false } },
  });
  assert.deepEqual(
    openResult.violations.map((v) => v.id),
    [],
  );
});

test("Burmese calendar keeps its language and ISO date when moving across month end", async () => {
  const user = userEvent.setup();
  function Example() {
    const [value, setValue] = React.useState("2026-01-31");
    return (
      <ui.DatePicker
        id="my-date"
        label="ရက်စွဲ"
        language="my"
        value={value}
        onChange={setValue}
        firstDayOfWeek={0}
        dateFormat="dd/MM/yyyy"
      />
    );
  }
  render(<Example />);
  assert.ok(screen.getByText("31/01/2026"));
  await user.click(screen.getByRole("button", { name: "ရက်စွဲ — ပြက္ခဒိန် ဖွင့်ရန်" }));
  const grid = screen.getByRole("grid");
  assert.match(grid.getAttribute("aria-label") ?? "", /[\u1000-\u109f]/);
  assert.equal(grid.closest("[lang]")?.getAttribute("lang"), "my");
  await user.keyboard("{ArrowRight}{Enter}");
  assert.equal((screen.getByLabelText("ရက်စွဲ") as HTMLInputElement).value, "2026-02-01");
  assert.ok(screen.getByText("01/02/2026"));
  cleanup();
  const localMidnight = new Date("2026-01-31T17:30:00Z");
  render(
    <ui.Calendar
      mode="single"
      timeZone="Asia/Yangon"
      selected={localMidnight}
      defaultMonth={localMidnight}
    />,
  );
  assert.ok(screen.getByRole("grid", { name: "February 2026" }));
  assert.equal(screen.getByRole("button", { name: "Sunday, February 1, 2026" }).textContent, "1");
});
