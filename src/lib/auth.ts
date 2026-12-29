import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

const googleConfigured =
  Boolean(process.env.GOOGLE_CLIENT_ID) &&
  Boolean(process.env.GOOGLE_CLIENT_SECRET) &&
  !process.env.GOOGLE_CLIENT_ID?.includes("votre-google-client-id");

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET || "lamas-dev-auth-secret-2026",
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    ...(googleConfigured
      ? [
          Google({
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
          }),
        ]
      : [
          Google({
            clientId: process.env.GOOGLE_CLIENT_ID || "configure-google-client-id",
            clientSecret: process.env.GOOGLE_CLIENT_SECRET || "configure-google-client-secret",
          }),
        ]),
    Credentials({
      name: "Identifiants LAMAS",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" },
      },
      async authorize(credentials) {
        const email = String(credentials?.email || "").trim().toLowerCase();
        const password = String(credentials?.password || "");
        if (!email || !password) return null;

        const user = await prisma.utilisateur.findUnique({
          where: { email },
          include: { employe: true },
        });
        if (!user || !user.motDePasseHash) return null;

        const valid = await bcrypt.compare(password, user.motDePasseHash);
        if (!valid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.employe
            ? `${user.employe.prenom} ${user.employe.nom}`
            : user.name || user.email,
          image: user.image,
          role: user.role,
          employeId: user.employe?.id ?? null,
          matricule: user.employe?.matricule ?? null,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google" && user.email) {
        const email = user.email.toLowerCase();
        let dbUser = await prisma.utilisateur.findUnique({
          where: { email },
          include: { employe: true },
        });

        if (!dbUser) {
          dbUser = await prisma.utilisateur.create({
            data: {
              email,
              name: user.name || email.split("@")[0],
              image: user.image,
              emailVerified: new Date(),
              role: "EMPLOYE",
            },
            include: { employe: true },
          });
        }

        await prisma.account.upsert({
          where: {
            provider_providerAccountId: {
              provider: account.provider,
              providerAccountId: account.providerAccountId,
            },
          },
          update: {
            access_token: account.access_token,
            refresh_token: account.refresh_token,
            expires_at: account.expires_at,
            id_token: account.id_token,
          },
          create: {
            userId: dbUser.id,
            type: account.type,
            provider: account.provider,
            providerAccountId: account.providerAccountId,
            access_token: account.access_token,
            refresh_token: account.refresh_token,
            expires_at: account.expires_at,
            token_type: account.token_type,
            scope: account.scope,
            id_token: account.id_token,
          },
        });
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user?.email) {
        const dbUser = await prisma.utilisateur.findUnique({
          where: { email: user.email.toLowerCase() },
          include: { employe: true },
        });
        if (dbUser) {
          token.userId = dbUser.id;
          token.role = dbUser.role;
          token.employeId = dbUser.employe?.id ?? null;
          token.matricule = dbUser.employe?.matricule ?? null;
          token.name = dbUser.employe
            ? `${dbUser.employe.prenom} ${dbUser.employe.nom}`
            : dbUser.name || dbUser.email;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.userId || "");
        session.user.role = (token.role as "ADMINISTRATEUR" | "RESPONSABLE_RH" | "EMPLOYE") || "EMPLOYE";
        session.user.employeId = (token.employeId as number | null) ?? null;
        session.user.matricule = (token.matricule as string | null) ?? null;
      }
      return session;
    },
  },
});

export function isGoogleAuthConfigured(): boolean {
  return googleConfigured;
}

