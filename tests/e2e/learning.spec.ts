// Studying, through the real screens: read at the library, answer the librarian, be sent back, sleep, come back later.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const SAVE_KEY = 'top-down-farm.save';

interface FileQuestion { text: string; choices?: string[]; answer: number | boolean }
const lesson = JSON.parse(readFileSync('public/lessons/computer-hardware.json', 'utf8')) as {
    reading: unknown[];
    questions: FileQuestion[];
};

/** The button that answers a question rightly, as it reads on screen. */
const rightLabel = (question: FileQuestion): string =>
    question.choices ? question.choices[question.answer as number] : question.answer ? 'True' : 'False';

async function waitForScene (page: Page, key: string)
{
    await page.waitForFunction(k => (window as any).__game?.scene.isActive(k), key);
}

async function startInLibrary (page: Page)
{
    await page.goto('/');
    await page.evaluate(k => localStorage.removeItem(k), SAVE_KEY);
    await page.reload();
    await waitForScene(page, 'MainMenu');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'UI');
    await page.evaluate(() => (window as any).__game.scene.getScene('Game').scene.restart({ map: 'library', spawn: 'default' }));
    await page.waitForFunction(() => (window as any).__game.scene.getScene('Game').level?.name === 'library');
    await waitForScene(page, 'UI');
}

async function readAtTheShelf (page: Page)
{
    await page.evaluate(() =>
    {
        const game = (window as any).__game.scene.getScene('Game');
        game.teleport(3, 4);
        game.player.setFacing('up');
    });
    await page.waitForTimeout(150);
    await page.keyboard.press('e');
    await page.locator('.lesson-list li').first().getByRole('button', { name: 'Read' }).click();
    for (let i = 1; i < lesson.reading.length; i++) { await page.getByRole('button', { name: 'Next page' }).click(); }
    await page.getByRole('button', { name: 'Finish reading' }).click();
    await page.keyboard.press('Escape');
    await expect(page.locator('.lesson-screen')).toHaveCount(0);
    await waitForScene(page, 'Game');
}

async function startQuiz (page: Page)
{
    await page.evaluate(() => (window as any).__game.scene.getScene('Game').talk('noy'));
    await waitForScene(page, 'Dialogue');
    await page.keyboard.press('t');
    await page.locator('.lesson-list li').first().getByRole('button').click();
}

async function answer (page: Page, rightly: boolean)
{
    const asked = await page.locator('.lesson-panel h3').innerText();
    const question = lesson.questions.find(q => q.text === asked)!;
    const options = page.locator('.lesson-options button');
    const labels = await options.allInnerTexts();
    const right = labels.findIndex(label => label.trim() === rightLabel(question));
    expect(right).toBeGreaterThanOrEqual(0);
    await options.nth(rightly ? right : (right + 1) % labels.length).click();
    await page.getByRole('button', { name: /Continue/ }).click();
}

const stored = (page: Page) => page.evaluate(k => JSON.parse(localStorage.getItem(k)!), SAVE_KEY);

test('reading at the library, then answering the librarian, pays and is kept', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await startInLibrary(page);
    await readAtTheShelf(page);

    await startQuiz(page);
    // The game waits while the screen is up, and does not hear its keys.
    await expect.poll(() => page.evaluate(() => (window as any).__game.scene.isPaused('Game'))).toBe(true);
    await page.keyboard.press('3');
    await page.getByRole('button', { name: /Continue/ }).click();
    for (let i = 1; i < 5; i++) { await answer(page, true); }
    await expect(page.locator('.lesson-panel h3')).toContainText('Round over');
    await page.getByRole('button', { name: 'Done' }).click();
    await page.keyboard.press('Escape');
    await waitForScene(page, 'Game');

    const save = await stored(page);
    expect(save.selected).toBe(0);
    expect(save.money).toBeGreaterThanOrEqual(500 + 4 * 40);
    expect(save.learning['computer-hardware'].rounds).toBe(1);

    await page.reload();
    await waitForScene(page, 'MainMenu');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'UI');
    await page.keyboard.press('l');
    await expect(page.locator('.lesson-result').first()).toContainText('Rounds: 1');
    await page.keyboard.press('Escape');
    await expect(page.locator('.lesson-screen')).toHaveCount(0);
    expect(errors).toEqual([]);
});

test('three wrong answers send the student back to the shelf', async ({ page }) =>
{
    await startInLibrary(page);
    await readAtTheShelf(page);

    await startQuiz(page);
    for (let i = 0; i < 5; i++) { await answer(page, i >= 3); }
    await expect(page.locator('.lesson-panel')).toContainText('Read the lesson again at the library');
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('.lesson-list li').first().getByRole('button')).toBeDisabled();
    await page.keyboard.press('Escape');
    await waitForScene(page, 'Game');

    await readAtTheShelf(page);
    await startQuiz(page);
    await expect(page.locator('.lesson-panel')).toContainText('Question 1 of 5');
});

test('a night in bed brings back only half the energy', async ({ page }) =>
{
    await startInLibrary(page);
    await page.evaluate(async () =>
    {
        const { energy } = await import('/src/game/state/energy.ts' as string);
        energy.restore(4);
        (window as any).__game.scene.getScene('Game').endDay('bed');
    });
    await expect.poll(async () => (await stored(page)).day).toBe(2);
    expect((await stored(page)).energy).toBe(50);
});
