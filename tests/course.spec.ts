import { expect, test } from "@playwright/test";

test("Day 1 lesson, libraries, seller role-play, and responsive navigation", async ({ page }) => {
  await page.goto("./#day/1");
  await expect(page.getByRole("heading", { name: "Greetings and polite expressions" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Polite questions with vous" })).toBeVisible();
  await page.getByRole("link", { name: "Vocabulary", exact: true }).click();
  await page.getByRole("combobox", { name: "Filter by lesson" }).selectOption("1");
  await page.getByRole("searchbox").fill("boutique");
  await expect(page.getByText("1 result")).toBeVisible();
  await expect(page.getByText("une boutique", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Sentences", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sentences" })).toBeVisible();
  await page.getByRole("link", { name: "Phrases", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Phrases" })).toBeVisible();
  await page.getByRole("link", { name: "Situations", exact: true }).click();
  await page.getByRole("button", { name: "Reveal reply" }).first().click();
  await expect(page.locator("ol.dialogue").getByText("Hello! Do you have a minute?", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Hide English" }).click();
  await expect(page.locator("ol.dialogue").getByText("Hello! Do you have a minute?", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Collapse lessons" }).click();
  await expect(page.getByRole("navigation", { name: "Course lessons" })).toBeHidden();
  await page.getByRole("button", { name: "Expand lessons" }).click();
  await expect(page.getByRole("navigation", { name: "Course lessons" })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open lessons" }).click();
  await page.getByRole("link", { name: "Day 1, Greetings and polite expressions" }).click();
  await expect(page.getByRole("navigation", { name: "Course lessons" })).toBeHidden();
  await expect(page.getByRole("heading", { name: "Greetings and polite expressions" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("Speech dispatches the French (France) voice at normal and slow speeds", async ({ page }) => {
  await page.addInitScript(() => {
    const requests: Array<{ text: string; language: string; voice: string; rate: number }> = [];
    const engine = {
      getVoices: () => [{ lang: "en-US", name: "English", voiceURI: "en" },
        { lang: "fr-CA", name: "French Canada", voiceURI: "ca" },
        { lang: "fr-FR", name: "French France", voiceURI: "fr" }],
      cancel: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      speak: (utterance: SpeechSynthesisUtterance) => {
        requests.push({ text: utterance.text, language: utterance.lang, voice: utterance.voice?.voiceURI ?? "", rate: utterance.rate });
        setTimeout(() => utterance.onend?.(new Event("end") as SpeechSynthesisEvent), 0);
      },
    };
    Object.defineProperty(window, "speechSynthesis", { value: engine });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      value: class { constructor(public text: string) {} },
    });
    Object.defineProperty(window, "speechRequests", { value: requests });
  });
  await page.goto("./#day/1");
  await page.locator("#lesson-expressions").getByRole("button", { name: "Play un commerce", exact: true }).click();
  await page.locator("#lesson-expressions").getByRole("button", { name: "Play slowly un commerce", exact: true }).click();
  const requests = await page.evaluate(() => Reflect.get(window, "speechRequests"));
  expect(requests).toEqual([
    { text: "un commerce", language: "fr-FR", voice: "fr", rate: 1 },
    { text: "un commerce", language: "fr-FR", voice: "fr", rate: 0.72 },
  ]);
});

test("Select text, save and review a card, finish a quiz, and reload progress", async ({ page }) => {
  await page.goto("./#day/1");
  await page.locator("#lesson-expressions [data-french]").filter({ hasText: /^une boutique$/ }).evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await page.getByRole("button", { name: "Study selected text" }).click();
  await expect(page.getByRole("textbox", { name: "English meaning" })).toHaveValue("a shop");
  await page.getByRole("button", { name: "Add to flashcards" }).click();
  await page.getByRole("link", { name: "Flashcards", exact: true }).click();
  await page.getByRole("button", { name: "Reveal meaning" }).click();
  await expect(page.getByText("a shop", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Good", exact: true }).click();
  await expect(page.getByText("You’re caught up", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Lesson", exact: true }).click();
  const quiz = page.locator("section").filter({ has: page.getByRole("heading", { name: "Quick quiz", exact: true }) });
  await quiz.getByRole("button", { name: /a business or shop/ }).click();
  await quiz.getByRole("button", { name: "Next question" }).click();
  await quiz.getByRole("button", { name: /Hello!/ }).click();
  await quiz.getByRole("button", { name: "Next question" }).click();
  await quiz.getByRole("button", { name: /Do you have a minute/ }).click();
  await quiz.getByRole("button", { name: "Next question" }).click();
  await quiz.getByRole("button", { name: /Bonjour, vous avez une minute/, exact: false }).filter({ has: page.locator(".choice-index") }).click();
  await quiz.getByRole("button", { name: "See results" }).click();
  await expect(quiz.getByText("Quiz complete · 4 of 4 correct")).toBeVisible();
  await page.getByRole("button", { name: "Mark complete" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Completed", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(quiz.getByText("Question 1 of 4 · Best 100%")).toBeVisible();
  await page.getByRole("link", { name: "Flashcards", exact: true }).click();
  await page.getByRole("button", { name: "All cards (1)" }).click();
  await expect(page.getByText("une boutique", { exact: true })).toBeVisible();
});

test("All 30 lessons have working lesson and scenario routes", async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const { lessons } = await import("../lib/course");
  expect(lessons).toHaveLength(30);
  const ids = lessons.flatMap((lesson) => lesson.items.map((item) => item.id));
  expect(new Set(ids).size).toBe(ids.length);
  await page.goto("./#day/1");

  for (const [index, lesson] of lessons.entries()) {
    const number = index + 1;
    const kinds = new Set(lesson.items.map((item) => item.type));
    expect([...kinds].sort()).toEqual(["P", "R", "S", "V"]);
    expect(lesson.items.filter((item) => item.type === "V").length).toBeGreaterThanOrEqual(15);
    expect(lesson.items.filter((item) => item.type === "S").length).toBeGreaterThanOrEqual(10);
    expect(lesson.quiz.options).toHaveLength(3);
    expect(lesson.quiz.options[lesson.quiz.correct].fr.length).toBeGreaterThan(0);
    await page.goto("./#day/" + number);
    await expect(page.getByRole("heading", { name: lesson.title, exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: lesson.grammar.title, exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Quick quiz", exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Situations", exact: true }).click();
    await expect(page.getByRole("button", { name: "Reveal reply" }).first()).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("Existing progress is recovered and a selected word can be saved on its own", async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("bonjour-commerce-v1")) return;
    localStorage.setItem("bonjour-commerce-v1", JSON.stringify({
      last: 30, complete: [2, 1], voice: "", speed: "0.74",
      deck: { "fr:un commerce": { fr: "un commerce", en: "a shop", due: 0, streak: 1 } },
    }));
  });
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Final practical examination" })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Completed lessons" })).toHaveJSProperty("value", 2);
  await page.getByRole("button", { name: "WEEK 1 French foundations" }).click();
  await page.getByRole("link", { name: "Day 1, Greetings and polite expressions, completed" }).click();
  await expect(page.getByRole("button", { name: "Completed", exact: true })).toBeVisible();
  await page.locator("#lesson-expressions [data-french]").filter({ hasText: /^une boutique$/ }).evaluate((element) => {
    const range = document.createRange();
    range.setStart(element.firstChild!, 4);
    range.setEnd(element.firstChild!, 12);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await page.getByRole("button", { name: "Study selected text" }).click();
  await expect(page.getByRole("dialog").locator("[lang=fr]")).toHaveText("boutique");
  await page.getByRole("textbox", { name: "English meaning" }).fill("shop");
  await page.getByRole("button", { name: "Add to flashcards" }).click();
  await page.getByRole("link", { name: "Flashcards", exact: true }).click();
  await expect(page.getByRole("button", { name: "Due (2)" })).toBeVisible();
  await page.getByRole("button", { name: "Next card" }).click();
  await expect(page.getByText("boutique", { exact: true })).toBeVisible();
});

test("Dashboard, theme, searchable lessons, demo, and exam routes work", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "French for Business", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Open day/ })).toHaveCount(30);
  await page.getByRole("button", { name: "Use dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("link", { name: "Search the course" }).click();
  await page.getByRole("searchbox", { name: "Search the course" }).fill("technical questions");
  await expect(page.getByRole("link", { name: "Day 23 · Answering technical questions" })).toBeVisible();
  await page.getByRole("link", { name: "Product demo", exact: true }).click();
  await page.getByRole("button", { name: "Next demo step" }).click();
  await expect(page.getByRole("heading", { name: "Try NFC", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Daily examinations", exact: true }).click();
  await page.getByRole("button", { name: "Day 30 · Final practical" }).click();
  await expect(page.getByRole("heading", { name: "Final practical examination" })).toBeVisible();
  await expect(page.getByText("Question 1 of 7")).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("Study checklist, listening practice, CSV download, and microphone playback are functional", async ({ page, context }) => {
  await context.grantPermissions(["microphone"]);
  await page.goto("./#day/1");
  const check = page.getByRole("checkbox", { name: "Practiced the seller’s role" });
  await check.check();
  await expect(check).toBeChecked();
  const exercise = page.locator("#lesson-practice");
  await expect(exercise.getByRole("button", { name: "Play dictation prompt", exact: true })).toBeVisible();
  await exercise.getByRole("textbox", { name: "Your French answer" }).fill("Une phrase différente");
  await exercise.getByRole("button", { name: "Check answer" }).click();
  await expect(exercise.getByText("Compare your answer with the model")).toBeVisible();
  await exercise.getByRole("button", { name: "Match vocabulary" }).click();
  await expect(exercise.getByRole("combobox")).toHaveCount(3);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download revision sheet" }).click();
  expect((await download).suggestedFilename()).toBe("bonjour-commerce-day-1.csv");
  await page.locator("#lesson-expressions").getByRole("button", { name: "Study un commerce", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".phonetic")).toHaveText(/\/.+\//);
  await dialog.getByRole("button", { name: "Start recording" }).click();
  await expect(dialog.getByRole("button", { name: "Stop recording" })).toBeVisible();
  await expect(dialog.getByText("Recording · 1s", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Stop recording" }).click();
  await expect(dialog.locator("audio")).toHaveAttribute("src", /^blob:/);
  await dialog.getByRole("button", { name: "Close dialog" }).click();
  await page.reload();
  await expect(check).toBeChecked();
});
