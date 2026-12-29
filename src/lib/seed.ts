import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { calculerHashGabarit, chiffrerGabarit } from "@/lib/crypto";

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const existingCount = await prisma.utilisateur.count();
  if (existingCount > 0) return;

  const [serviceDev, serviceRh, serviceProd] = await Promise.all([
    prisma.service.create({ data: { nom: "Informatique & Biométrie" } }),
    prisma.service.create({ data: { nom: "Ressources Humaines" } }),
    prisma.service.create({ data: { nom: "Production & Qualité LAMAS" } }),
  ]);

  const [horaireStandard, horaireMatin] = await Promise.all([
    prisma.horaire.create({
      data: {
        nom: "Standard Administratif (08h00 - 17h00)",
        heureDebut: "08:00",
        heureFin: "17:00",
        toleranceMinutes: 15,
      },
    }),
    prisma.horaire.create({
      data: {
        nom: "Équipe Matin (07h30 - 15h30)",
        heureDebut: "07:30",
        heureFin: "15:30",
        toleranceMinutes: 10,
      },
    }),
  ]);

  const passwordHash = await bcrypt.hash("Lamas@2026", 10);
  const deviceKeyHash = await bcrypt.hash("TMF20-SECRET-LAMAS-01", 10);
  const backupPinHash = await bcrypt.hash("1234", 10);

  const appareilPrincipal = await prisma.appareil.create({
    data: {
      nom: "Borne Accueil Principal — TATVIK TMF20",
      codePoste: "TATVIK-TMF20-01",
      modele: "TATVIK TMF20 (FAP20 RD)",
      cleSecreteHash: deviceKeyHash,
      autorise: true,
    },
  });

  await prisma.appareil.create({
    data: {
      nom: "Atelier Production — TATVIK TMF20",
      codePoste: "TATVIK-TMF20-02",
      modele: "TATVIK TMF20 (FAP20 RD)",
      cleSecreteHash: deviceKeyHash,
      autorise: true,
    },
  });

  const adminUser = await prisma.utilisateur.create({
    data: {
      email: "admin@lamas.com",
      motDePasseHash: passwordHash,
      role: "ADMINISTRATEUR",
      name: "Ulrich Mfoloum",
    },
  });

  const rhUser = await prisma.utilisateur.create({
    data: {
      email: "rh@lamas.com",
      motDePasseHash: passwordHash,
      role: "RESPONSABLE_RH",
      name: "Claire Ngo",
    },
  });

  const emp1User = await prisma.utilisateur.create({
    data: {
      email: "employe@lamas.com",
      motDePasseHash: passwordHash,
      role: "EMPLOYE",
      name: "Samuel Kamga",
    },
  });

  const emp2User = await prisma.utilisateur.create({
    data: {
      email: "nadia.fotsing@lamas.com",
      motDePasseHash: passwordHash,
      role: "EMPLOYE",
      name: "Nadia Fotsing",
    },
  });

  const empAdmin = await prisma.employe.create({
    data: {
      matricule: "LAM-001",
      nom: "Mfoloum",
      prenom: "Ulrich",
      poste: "Administrateur Systèmes",
      actif: true,
      consentementBiometrie: true,
      dateConsentement: new Date(),
      codeSecoursHash: backupPinHash,
      utilisateurId: adminUser.id,
      serviceId: serviceDev.id,
      horaireId: horaireStandard.id,
    },
  });

  const empRh = await prisma.employe.create({
    data: {
      matricule: "LAM-002",
      nom: "Ngo",
      prenom: "Claire",
      poste: "Responsable RH",
      actif: true,
      consentementBiometrie: true,
      dateConsentement: new Date(),
      codeSecoursHash: backupPinHash,
      utilisateurId: rhUser.id,
      serviceId: serviceRh.id,
      horaireId: horaireStandard.id,
    },
  });

  const emp1 = await prisma.employe.create({
    data: {
      matricule: "LAM-003",
      nom: "Kamga",
      prenom: "Samuel",
      poste: "Technicien Qualité",
      actif: true,
      consentementBiometrie: true,
      dateConsentement: new Date(),
      codeSecoursHash: backupPinHash,
      utilisateurId: emp1User.id,
      serviceId: serviceProd.id,
      horaireId: horaireStandard.id,
    },
  });

  const emp2 = await prisma.employe.create({
    data: {
      matricule: "LAM-004",
      nom: "Fotsing",
      prenom: "Nadia",
      poste: "Opératrice Production",
      actif: true,
      consentementBiometrie: true,
      dateConsentement: new Date(),
      codeSecoursHash: backupPinHash,
      utilisateurId: emp2User.id,
      serviceId: serviceProd.id,
      horaireId: horaireMatin.id,
    },
  });

  // Enrôlement de démonstration TATVIK TMF20 (gabarits chiffrés AES-256-GCM)
  for (const emp of [empAdmin, empRh, emp1, emp2]) {
    const rawTemplate = `TMF20-FMR-V2::${emp.matricule}`;
    await prisma.empreinteBiometrique.create({
      data: {
        doigt: "Index droit",
        gabaritChiffre: chiffrerGabarit(rawTemplate),
        empreinteHash: calculerHashGabarit(rawTemplate),
        active: true,
        employeId: emp.id,
      },
    });
  }

  // Pointages récents réalistes
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const arrivalOnTime = new Date(today);
  arrivalOnTime.setHours(7, 54, 0, 0);
  const departOnTime = new Date(today);
  departOnTime.setHours(17, 3, 0, 0);

  const arrivalLate = new Date(today);
  arrivalLate.setHours(8, 28, 0, 0);

  await prisma.pointage.createMany({
    data: [
      {
        datePointage: today,
        heureArrivee: arrivalOnTime,
        heureDepart: departOnTime,
        statut: "SORTIE_TERMINEE",
        enRetard: false,
        minutesRetard: 0,
        methode: "BIOMETRIE_TMF20",
        employeId: empRh.id,
        appareilId: appareilPrincipal.id,
      },
      {
        datePointage: today,
        heureArrivee: arrivalLate,
        heureDepart: null,
        statut: "RETARD",
        enRetard: true,
        minutesRetard: 28,
        methode: "BIOMETRIE_TMF20",
        employeId: emp1.id,
        appareilId: appareilPrincipal.id,
      },
    ],
  });

  // Congé de démonstration
  const nextWeekStart = new Date(today);
  nextWeekStart.setDate(nextWeekStart.getDate() + 5);
  const nextWeekEnd = new Date(nextWeekStart);
  nextWeekEnd.setDate(nextWeekEnd.getDate() + 2);

  await prisma.conge.create({
    data: {
      dateDebut: nextWeekStart,
      dateFin: nextWeekEnd,
      motif: "Mission audit qualité client",
      type: "MISSION",
      statut: "EN_ATTENTE",
      employeId: emp2.id,
    },
  });

  await prisma.jourFerie.create({
    data: {
      date: new Date("2027-01-01T00:00:00.000Z"),
      nom: "Jour de l'An",
    },
  });

  await prisma.auditLog.create({
    data: {
      action: "INITIALISATION_SYSTEME",
      cible: "LAMAS-PRESENCES",
      details: "Mise en service initiale des bornes TATVIK TMF20 et comptes UML",
      utilisateurId: adminUser.id,
    },
  });
}

