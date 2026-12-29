import test from "node:test";
import assert from "node:assert/strict";
import {
  calculerHashGabarit,
  chiffrerGabarit,
  dechiffrerGabarit,
} from "../src/lib/crypto.ts";
import {
  calculerDureeMinutes,
  evaluerRetard,
  formatDuree,
} from "../src/lib/utils.ts";

test("AES-256-GCM chiffre et déchiffre un gabarit TATVIK TMF20 avec IV unique", () => {
  const gabarit = "TMF20-FMR-V2::LAM-003";
  const enc1 = chiffrerGabarit(gabarit);
  const enc2 = chiffrerGabarit(gabarit);

  assert.notEqual(enc1, gabarit);
  assert.notEqual(enc1, enc2, "Deux chiffrements doivent utiliser un IV aléatoire différent");
  assert.equal(dechiffrerGabarit(enc1), gabarit);
  assert.equal(dechiffrerGabarit(enc2), gabarit);
  assert.throws(() => dechiffrerGabarit("invalide"));
});

test("HMAC-SHA256 génère un digest déterministe pour l'identification biométrique", () => {
  const h1 = calculerHashGabarit("TMF20-FMR-V2::LAM-001");
  const h2 = calculerHashGabarit("  TMF20-FMR-V2::LAM-001  ");
  const h3 = calculerHashGabarit("TMF20-FMR-V2::LAM-002");

  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
});

test("evaluerRetard respecte la tolérance en minutes définie sur Horaire", () => {
  const aLHeure = new Date(2026, 11, 28, 7, 58, 0);
  const dansTolerance = new Date(2026, 11, 28, 8, 15, 0);
  const enRetard = new Date(2026, 11, 28, 8, 25, 0);

  assert.deepEqual(evaluerRetard(aLHeure, "08:00", 15), {
    enRetard: false,
    minutesRetard: 0,
  });
  assert.deepEqual(evaluerRetard(dansTolerance, "08:00", 15), {
    enRetard: false,
    minutesRetard: 0,
  });
  assert.deepEqual(evaluerRetard(enRetard, "08:00", 15), {
    enRetard: true,
    minutesRetard: 25,
  });
});

test("calculerDureeMinutes et formatDuree gèrent les sessions ouvertes et terminées", () => {
  const arrivee = new Date(2026, 11, 28, 8, 0, 0);
  const depart = new Date(2026, 11, 28, 16, 45, 0);

  assert.equal(calculerDureeMinutes(arrivee, null), 0);
  assert.equal(formatDuree(0), "En cours");
  assert.equal(calculerDureeMinutes(arrivee, depart), 525);
  assert.equal(formatDuree(525), "8h 45m");
});

