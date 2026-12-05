"use client";
import { useState } from "react";
import { useTheme } from "next-themes";
import { ArrowDownLeft, ArrowUpRight, Check, Info, Moon, Sun } from "lucide-react";
import { LanguageProvider, LanguageToggle, useLanguage } from "@/components/auth/language";
import {
  Button,
  AnimatedButton,
  Input,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Textarea,
  Checkbox,
  RadioGroup,
  Radio,
  Switch,
  DatePicker,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Modal,
  ModalTrigger,
  ModalContent,
  ModalHeader,
  ModalTitle,
  ModalDescription,
  ModalFooter,
  ModalClose,
  Drawer,
  DrawerTrigger,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerFooter,
  DrawerClose,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  Popover,
  PopoverTrigger,
  PopoverContent,
  Label,
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableCaption,
  PagePagination,
  Badge,
  Avatar,
  AvatarFallback,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
  Progress,
  EmptyState,
  MotionPanel,
  useToast,
} from "./index";
export function DesignSystemShowcase() {
  return (
    <LanguageProvider initialLanguage="en">
      <Showcase />
    </LanguageProvider>
  );
}
function Showcase() {
  const { language } = useLanguage(),
    my = language === "my",
    { resolvedTheme, setTheme } = useTheme(),
    { toast } = useToast();
  const text = (en: string, mm: string) => (my ? mm : en);
  const [currency, setCurrency] = useState("MMK"),
    [income, setIncome] = useState(true),
    [email, setEmail] = useState(false),
    [date, setDate] = useState("2026-11-29"),
    [page, setPage] = useState(1),
    [weekStart, setWeekStart] = useState<0 | 1>(1);
  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-income-text">
            MoneyTrack / UI
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {text("A clearer way to see your money.", "သင့်ငွေကြေးကို ရှင်းလင်းစွာ စီမံပါ။")}
          </h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            {text(
              "Design system playground. These examples stay in this page; no financial records are saved.",
              "Design system နမူနာစာမျက်နှာ ဖြစ်ပါသည်။ ငွေစာရင်းအစစ်များကို မသိမ်းပါ။",
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <LanguageToggle />
          <Button
            variant="outline"
            size="icon"
            aria-label={text("Toggle theme", "အလင်း/အမှောင် ပြောင်းရန်")}
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            <Sun className="hidden dark:block" />
            <Moon className="dark:hidden" />
          </Button>
        </div>
      </header>
      <nav
        aria-label={text("Component sections", "Component အပိုင်းများ")}
        className="flex gap-5 overflow-auto border-b pb-3 text-sm"
      >
        <a href="#foundations">{text("Foundations", "အခြေခံပုံစံ")}</a>
        <a href="#forms">{text("Forms", "ဖြည့်သွင်းရန်")}</a>
        <a href="#overlays">{text("Overlays", "အပိုပြတင်းပေါက်များ")}</a>
        <a href="#data">{text("Data", "အချက်အလက်များ")}</a>
        <a href="#feedback">{text("Feedback", "အသိပေးချက်များ")}</a>
      </nav>
      <section id="foundations" className="scroll-mt-8">
        <h2 className="mb-4 text-xl font-semibold">{text("Foundations", "အခြေခံပုံစံ")}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-income text-income-foreground">
                <ArrowDownLeft aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-semibold">{text("Income · Emerald", "ဝင်ငွေ · Emerald")}</h3>
                <p className="text-sm text-muted-foreground">
                  {text("Positive movement", "ငွေဝင် မှတ်တမ်းများ")}
                </p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-expense text-expense-foreground">
                <ArrowUpRight aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-semibold">{text("Expense · Rose", "အသုံးစရိတ် · Rose")}</h3>
                <p className="text-sm text-muted-foreground">
                  {text("Clear, calm emphasis", "အသုံးစရိတ် မှတ်တမ်းများ")}
                </p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <h3 className="font-semibold">Inter + Noto Sans Myanmar</h3>
              <p className="mt-2 text-sm text-muted-foreground">Aa 0123456789 · မြန်မာစာ ၁၂၃၄၅</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {text("Zinc surfaces · comfortable type", "Zinc နောက်ခံ · ဖတ်ရှုရလွယ်သော စာလုံး")}
              </p>
            </CardContent>
          </Card>
        </div>
      </section>
      <section id="forms" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-semibold">
          {text("Form controls", "ဖြည့်သွင်းရန် ပုံစံများ")}
        </h2>
        <div className="grid items-start gap-5 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{text("Everyday inputs", "နေ့စဉ် ဖြည့်သွင်းမှုများ")}</CardTitle>
              <CardDescription>
                {text(
                  "Clear labels and a 44 px control height.",
                  "ရှင်းလင်းသော ခေါင်းစဉ်နှင့် အနည်းဆုံး 44 px အမြင့်။",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="sample-name">{text("Account name", "ငွေစာရင်းအမည်")}</Label>
                <Input id="sample-name" placeholder={text("Main account", "အဓိက ငွေစာရင်း")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sample-currency">{text("Currency", "ငွေကြေး")}</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger id="sample-currency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["MMK", "USD", "THB"].map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sample-note">{text("Note", "မှတ်ချက်")}</Label>
                <Textarea
                  id="sample-note"
                  placeholder={text("What was this for?", "ဘာအတွက် သုံးခဲ့ပါသလဲ?")}
                  maxLength={500}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sample-invalid">
                  {text("Amount · error example", "ပမာဏ · အမှားနမူနာ")}
                </Label>
                <Input
                  id="sample-invalid"
                  defaultValue="0"
                  inputMode="decimal"
                  aria-invalid
                  aria-describedby="sample-amount-error"
                />
                <p id="sample-amount-error" className="text-sm text-expense-text">
                  {text("Enter an amount greater than zero.", "သုညထက်ကြီးသော ပမာဏ ဖြည့်ပါ။")}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <AnimatedButton
                  onClick={() =>
                    toast({
                      title: text("Saved example", "နမူနာ သိမ်းပြီးပါပြီ။"),
                      variant: "success",
                    })
                  }
                >
                  <Check aria-hidden="true" />
                  {text("Save example", "နမူနာ သိမ်းရန်")}
                </AnimatedButton>
                <Button variant="outline">{text("Cancel", "မလုပ်တော့ပါ")}</Button>
                <Button loading>{text("Saving", "သိမ်းနေသည်")}</Button>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{text("Choices and dates", "ရွေးချယ်မှုနှင့် ရက်စွဲ")}</CardTitle>
              <CardDescription>
                {text(
                  "Use Tab, arrows, Space and Escape.",
                  "Tab၊ မြားခလုတ်၊ Space နှင့် Escape ကို သုံးနိုင်ပါသည်။",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex min-h-11 items-center gap-3">
                <Checkbox
                  id="sample-remember"
                  checked={income}
                  onCheckedChange={(v) => setIncome(v === true)}
                />
                <Label htmlFor="sample-remember">{text("Include income", "ဝင်ငွေ ပါဝင်ရန်")}</Label>
              </div>
              <div className="flex min-h-11 items-center gap-3">
                <Checkbox id="sample-mixed" checked="indeterminate" />
                <Label htmlFor="sample-mixed">
                  {text("Some selected", "တစ်စိတ်တစ်ပိုင်း ရွေးထားသည်")}
                </Label>
              </div>
              <div className="flex min-h-11 items-center justify-between gap-4">
                <Label htmlFor="sample-email">
                  {text("Email notifications", "အီးမေးလ် အသိပေးချက်များ")}
                </Label>
                <Switch id="sample-email" checked={email} onCheckedChange={setEmail} />
              </div>
              <fieldset className="space-y-2">
                <legend className="mb-2 text-sm font-medium">
                  {text("First day of week", "အပတ်၏ ပထမနေ့")}
                </legend>
                <RadioGroup
                  value={String(weekStart)}
                  onValueChange={(v) => setWeekStart(Number(v) as 0 | 1)}
                  aria-label={text("First day of week", "အပတ်၏ ပထမနေ့")}
                  className="flex flex-wrap gap-5"
                >
                  {(
                    [
                      ["1", "Monday", "တနင်္လာ"],
                      ["0", "Sunday", "တနင်္ဂနွေ"],
                    ] as const
                  ).map(([value, en, mm]) => (
                    <div key={value} className="flex min-h-11 items-center gap-2">
                      <Radio value={value} id={`week-${value}`} />
                      <Label htmlFor={`week-${value}`}>{text(en, mm)}</Label>
                    </div>
                  ))}
                </RadioGroup>
              </fieldset>
              <DatePicker
                id="sample-date"
                label={text("Transaction date", "ငွေစာရင်း ရက်စွဲ")}
                value={date}
                onChange={setDate}
                language={language}
                firstDayOfWeek={weekStart}
              />
              <div className="flex flex-wrap gap-3">
                <Button variant="income">
                  <ArrowDownLeft aria-hidden="true" />
                  {text("Income", "ဝင်ငွေ")}
                </Button>
                <Button variant="expense">
                  <ArrowUpRight aria-hidden="true" />
                  {text("Expense", "အသုံးစရိတ်")}
                </Button>
                <Button disabled>{text("Unavailable", "မရရှိနိုင်ပါ")}</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
      <section id="overlays" className="scroll-mt-8">
        <Card>
          <CardHeader>
            <CardTitle>{text("Overlays and contextual help", "ပြတင်းပေါက်နှင့် အကူအညီ")}</CardTitle>
            <CardDescription>
              {text(
                "Focus stays inside modal surfaces and returns to the trigger on close.",
                "Modal အတွင်း focus ကို ထိန်းထားပြီး ပိတ်သည့်အခါ မူလခလုတ်သို့ ပြန်ရောက်ပါမည်။",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Modal>
              <ModalTrigger asChild>
                <Button variant="outline">{text("Open modal", "Modal ဖွင့်ရန်")}</Button>
              </ModalTrigger>
              <ModalContent>
                <ModalHeader>
                  <ModalTitle>{text("A focused moment", "အချက်အလက်ကို စစ်ဆေးပါ")}</ModalTitle>
                  <ModalDescription>
                    {text(
                      "This is an example dialog. No changes are saved.",
                      "နမူနာပြတင်းပေါက် ဖြစ်ပါသည်။ အပြောင်းအလဲများ မသိမ်းပါ။",
                    )}
                  </ModalDescription>
                </ModalHeader>
                <p className="text-sm">
                  {text(
                    "Tab cycles through the dialog. Escape closes it.",
                    "Tab ဖြင့် ရွှေ့နိုင်ပြီး Escape ဖြင့် ပိတ်နိုင်ပါသည်။",
                  )}
                </p>
                <ModalFooter>
                  <ModalClose asChild>
                    <Button variant="outline">{text("Close", "ပိတ်ရန်")}</Button>
                  </ModalClose>
                </ModalFooter>
              </ModalContent>
            </Modal>
            <Drawer>
              <DrawerTrigger asChild>
                <Button variant="outline">{text("Open drawer", "Drawer ဖွင့်ရန်")}</Button>
              </DrawerTrigger>
              <DrawerContent side="right" className="space-y-5">
                <DrawerHeader>
                  <DrawerTitle>{text("Quick details", "အသေးစိတ်အချက်အလက်")}</DrawerTitle>
                  <DrawerDescription>
                    {text(
                      "An accessible edge panel for smaller screens.",
                      "ဖုန်းမျက်နှာပြင်များအတွက် ဘေးဘက်ပြတင်းပေါက်။",
                    )}
                  </DrawerDescription>
                </DrawerHeader>
                <p>
                  {text(
                    "Room for a short form or account summary.",
                    "ဖောင်တို သို့မဟုတ် ငွေစာရင်း အနှစ်ချုပ်ကို ဖော်ပြနိုင်ပါသည်။",
                  )}
                </p>
                <DrawerFooter>
                  <DrawerClose asChild>
                    <Button variant="outline">{text("Done", "ပြီးပါပြီ")}</Button>
                  </DrawerClose>
                </DrawerFooter>
              </DrawerContent>
            </Drawer>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline">{text("Open popover", "Popover ဖွင့်ရန်")}</Button>
              </PopoverTrigger>
              <PopoverContent aria-label={text("More information", "အပိုအချက်အလက်")}>
                <h3 className="font-semibold">
                  {text("A little more context", "အချက်အလက် အနည်းငယ်")}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  {text(
                    "Click outside or press Escape to close.",
                    "အပြင်ဘက်ကို နှိပ်ပါ သို့မဟုတ် Escape ဖြင့် ပိတ်ပါ။",
                  )}
                </p>
              </PopoverContent>
            </Popover>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={text("About this example", "နမူနာအကြောင်း")}
                >
                  <Info aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {text(
                  "Available on hover or keyboard focus.",
                  "Mouse တင်ခြင်း သို့မဟုတ် keyboard focus ဖြင့် ဖတ်နိုင်ပါသည်။",
                )}
              </TooltipContent>
            </Tooltip>
            <Button
              variant="outline"
              onClick={() =>
                toast({
                  title: text("Something needs attention", "အချက်အလက်ကို စစ်ဆေးပါ။"),
                  description: text(
                    "This is a sample error notification.",
                    "ဤသည်မှာ အမှားအသိပေးချက် နမူနာ ဖြစ်ပါသည်။",
                  ),
                  variant: "destructive",
                })
              }
            >
              {text("Show error toast", "အမှား Toast ပြရန်")}
            </Button>
          </CardContent>
        </Card>
      </section>
      <section id="data" className="scroll-mt-8">
        <Card>
          <CardHeader>
            <CardTitle>{text("Readable data", "ရှင်းလင်းသော အချက်အလက်များ")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex items-center gap-3">
              <Avatar role="img" aria-label={text("Example account avatar", "နမူနာ ကိုယ်ပုံ")}>
                <AvatarFallback aria-hidden="true">MT</AvatarFallback>
              </Avatar>
              <Badge variant="income">{text("Income", "ဝင်ငွေ")}</Badge>
              <Badge variant="expense">{text("Expense", "အသုံးစရိတ်")}</Badge>
              <Badge variant="secondary">{text("Example", "နမူနာ")}</Badge>
            </div>
            <Table aria-label={text("Example component data", "နမူနာ အချက်အလက် ဇယား")}>
              <TableCaption>
                {text(
                  "Example rows only · no account data.",
                  "နမူနာများသာဖြစ်ပြီး အကောင့်အချက်အလက် မပါဝင်ပါ။",
                )}
              </TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{text("Component", "Component")}</TableHead>
                  <TableHead scope="col">{text("State", "အခြေအနေ")}</TableHead>
                  <TableHead scope="col" className="text-right">
                    {text("Size", "အရွယ်အစား")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>{text("Button", "ခလုတ်")}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{text("Ready", "အသင့်")}</Badge>
                  </TableCell>
                  <TableCell className="text-right">44 px</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>{text("Card", "ကတ်")}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {text("Responsive", "မျက်နှာပြင်နှင့် ကိုက်ညီ")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">100%</TableCell>
                </TableRow>
              </TableBody>
            </Table>
            <PagePagination page={page} totalPages={8} onPageChange={setPage} language={language} />
          </CardContent>
        </Card>
      </section>
      <section id="feedback" className="grid scroll-mt-8 gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{text("Progress and loading", "တိုးတက်မှုနှင့် စောင့်ဆိုင်းမှု")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>{text("Budget used", "သုံးပြီး ဘတ်ဂျက်")}</span>
                <span>72%</span>
              </div>
              <Progress label={text("Budget used", "သုံးပြီး ဘတ်ဂျက်")} value={72} tone="expense" />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>{text("Savings goal", "စုဆောင်းငွေ ရည်မှန်းချက်")}</span>
                <span>45%</span>
              </div>
              <Progress label={text("Savings goal", "စုဆောင်းငွေ ရည်မှန်းချက်")} value={45} />
            </div>
            <div
              role="status"
              aria-busy="true"
              aria-label={text("Loading example", "စောင့်ဆိုင်းမှု နမူနာ")}
              className="flex items-center gap-3"
            >
              <Skeleton className="size-11 shrink-0 rounded-full" />
              <div className="w-full space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </div>
            <Tabs defaultValue="income">
              <TabsList
                aria-label={text("Example transaction types", "ငွေစာရင်း အမျိုးအစား နမူနာ")}
              >
                <TabsTrigger value="income">{text("Income", "ဝင်ငွေ")}</TabsTrigger>
                <TabsTrigger value="expense">{text("Expense", "အသုံးစရိတ်")}</TabsTrigger>
              </TabsList>
              <TabsContent value="income">
                <MotionPanel className="rounded-lg bg-income-subtle p-4 text-sm text-income-text">
                  {text(
                    "A positive step toward your goals.",
                    "ရည်မှန်းချက်အတွက် ဝင်ငွေကို စီမံပါ။",
                  )}
                </MotionPanel>
              </TabsContent>
              <TabsContent value="expense">
                <MotionPanel className="rounded-lg bg-expense-subtle p-4 text-sm text-expense-text">
                  {text(
                    "A clear record of everyday spending.",
                    "နေ့စဉ်အသုံးစရိတ်ကို မှတ်တမ်းတင်ပါ။",
                  )}
                </MotionPanel>
              </TabsContent>
            </Tabs>
            <Accordion type="single" collapsible>
              <AccordionItem value="help">
                <AccordionTrigger>
                  {text("How do keyboard controls work?", "Keyboard ဖြင့် မည်သို့ သုံးနိုင်ပါသလဲ?")}
                </AccordionTrigger>
                <AccordionContent>
                  {text(
                    "Tab moves between controls. Use arrow keys inside tabs, radios, selects and calendars. Space or Enter activates a control. Escape dismisses overlays.",
                    "Tab ဖြင့် ရွှေ့ပါ။ Tabs၊ radio၊ select နှင့် ပြက္ခဒိန်တွင် မြားခလုတ်များ သုံးပါ။ Space/Enter ဖြင့် ရွေးပြီး Escape ဖြင့် ပြတင်းပေါက် ပိတ်ပါ။",
                  )}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>
        <EmptyState
          title={text("A fresh start", "စတင်ရန် အဆင်သင့်")}
          description={text(
            "Empty states explain what comes next without blaming the user.",
            "အချက်အလက် မရှိသေးလျှင် ဆက်လုပ်ရမည့် အဆင့်ကို ရှင်းလင်းစွာ ဖော်ပြပါ။",
          )}
          action={
            <Button
              onClick={() =>
                toast({
                  title: text("Example action selected", "နမူနာ လုပ်ဆောင်ချက်ကို ရွေးပြီးပါပြီ။"),
                })
              }
            >
              {text("Try an action", "နမူနာ စမ်းကြည့်ရန်")}
            </Button>
          }
        />
      </section>
      <footer className="border-t py-4 text-xs text-muted-foreground">
        MoneyTrack · shadcn/ui + Radix · Inter + Noto Sans Myanmar
      </footer>
    </main>
  );
}
