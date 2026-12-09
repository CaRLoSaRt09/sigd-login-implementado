// Ventanas de captura: el estado que se MUESTRA sigue a las fechas. Una ventana guardada como «Abierto» cuyo cierre ya
// pasó se ve «Cerrado» (en Inicio y en Periodos), y una que aún no empieza se ve «Programado»: así el panel nunca dice
// «Abierto» con una ventana que ya terminó. Lo guardado no cambia. Compara TEXTO.
import { test, expect } from '@playwright/test';
import { enviarAcceso, normalizar } from './ayudantes.mjs';

// Datos de ejemplo: Plan 10/08/2026–30/11/2026 y Informe 01/10/2026–15/12/2026, ambos guardados «Abierto».
const estados = async (page, sel) => (await page.locator(sel).allInnerTexts()).map((t) => normalizar(t.replace(/\s+/g, ' ').trim()));

for (const [dia, esperado] of [
  ['2026-12-06T12:00:00-06:00', ['Cerrado', 'Abierto']],
  ['2026-07-01T12:00:00-06:00', ['Programado', 'Programado']],
]) {
  test(`periodos: el estado mostrado sigue a las fechas (${dia.slice(0, 10)})`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(dia));
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/');
    await enviarAcceso(page);
    await expect(page.locator('#app')).toBeVisible();

    // Inicio
    expect(await estados(page, '#homePeriodList .status')).toEqual(esperado);
    // Periodos: resumen y las insignias junto a cada ventana.
    await page.locator('#ni .ni', { hasText: 'Periodos' }).click();
    expect(await estados(page, '#periodOverviewList .status')).toEqual(esperado);
    expect(await estados(page, '#planStatePreview .status, #reportStatePreview .status')).toEqual(esperado);
    // Lo guardado no cambia: el selector sigue en «Abierto».
    await expect(page.locator('#planState')).toHaveValue('Abierto');
  });
}
