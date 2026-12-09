import { expect, test } from "@playwright/test";

test("Day 1 lesson, libraries, seller role-play, and responsive navigation", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "The first hello" })).toBeVisible();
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
  await page.getByRole("link", { name: "Day 1, The first hello" }).click();
  await expect(page.getByRole("navigation", { name: "Course lessons" })).toBeHidden();
  await expect(page.getByRole("heading", { name: "The first hello" })).toBeVisible();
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
  await page.goto("./");
  await page.locator("#lesson-expressions").getByRole("button", { name: "Play un commerce", exact: true }).click();
  await page.locator("#lesson-expressions").getByRole("button", { name: "Play slowly un commerce", exact: true }).click();
  const requests = await page.evaluate(() => Reflect.get(window, "speechRequests"));
  expect(requests).toEqual([
    { text: "un commerce", language: "fr-FR", voice: "fr", rate: 1 },
    { text: "un commerce", language: "fr-FR", voice: "fr", rate: 0.72 },
  ]);
});

test("Select text, save and review a card, finish a quiz, and reload progress", async ({ page }) => {
  await page.goto("./");
  await page.locator("[data-french]").filter({ hasText: /^une boutique$/ }).evaluate((element) => {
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
  await page.getByRole("button", { name: "Got it" }).click();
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
