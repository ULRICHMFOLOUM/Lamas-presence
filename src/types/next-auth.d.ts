import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email?: string | null;
      name?: string | null;
      image?: string | null;
      role: "ADMINISTRATEUR" | "RESPONSABLE_RH" | "EMPLOYE";
      employeId?: number | null;
      matricule?: string | null;
    };
  }

  interface User {
    role?: "ADMINISTRATEUR" | "RESPONSABLE_RH" | "EMPLOYE";
    employeId?: number | null;
    matricule?: string | null;
  }
}

