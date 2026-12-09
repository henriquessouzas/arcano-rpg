/**
 * Tipos das tabelas para consultas com Drizzle.
 * A fonte da verdade é supabase/migrations (inclusive RLS); este arquivo espelha as colunas.
 */
import type { CharacterChoicesInput, RulesetInput } from "@arcano/rules";
import {
  boolean,
  customType,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const campaignRole = pgEnum("campaign_role", [
  "mestre",
  "comestre",
  "jogador",
  "observador",
]);
export const characterStatus = pgEnum("character_status", [
  "rascunho",
  "pendente",
  "ajustes",
  "aprovado",
  "arquivado",
]);
export const noteVisibility = pgEnum("note_visibility", [
  "privada",
  "mestre",
  "grupo",
  "especifica",
]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
};
const withUpdated = {
  ...timestamps,
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey(),
  displayName: text("display_name").notNull(),
  avatarUrl: text("avatar_url"),
  ...withUpdated,
});

export const rulesets = pgTable("rulesets", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull(),
  key: text("key").notNull(),
  version: text("version").notNull(),
  name: text("name").notNull(),
  data: jsonb("data").$type<RulesetInput>().notNull(),
  sourceId: uuid("source_id"),
  isPublic: boolean("is_public").notNull().default(false),
  ...timestamps,
});

export const campaigns = pgTable("campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  rulesetId: uuid("ruleset_id").references(() => rulesets.id),
  /** Limites de criação de personagem da mesa; o formato é validado pelo site. */
  creationRules: jsonb("creation_rules").$type<Record<string, unknown>>().notNull().default({}),
  ...withUpdated,
});

export const campaignMembers = pgTable(
  "campaign_members",
  {
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull(),
    role: campaignRole("role").notNull(),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.campaignId, t.userId] })],
);

export const campaignInvites = pgTable("campaign_invites", {
  id: uuid("id").primaryKey().defaultRandom(),
  campaignId: uuid("campaign_id")
    .notNull()
    .references(() => campaigns.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(),
  role: campaignRole("role").notNull().default("jogador"),
  createdBy: uuid("created_by").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  maxUses: integer("max_uses"),
  uses: integer("uses").notNull().default(0),
  ...timestamps,
});

export const characters = pgTable("characters", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** null = personagem livre, fora de qualquer mesa. */
  campaignId: uuid("campaign_id").references(() => campaigns.id, { onDelete: "cascade" }),
  ownerId: uuid("owner_id").notNull(),
  name: text("name").notNull(),
  choices: jsonb("choices").$type<CharacterChoicesInput>().notNull(),
  status: characterStatus("status").notNull().default("rascunho"),
  reviewNote: text("review_note"),
  ...withUpdated,
});

export const notes = pgTable("notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Nula para anotação pessoal, fora de qualquer mesa (sempre privada). */
  campaignId: uuid("campaign_id").references(() => campaigns.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").notNull(),
  characterId: uuid("character_id").references(() => characters.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  visibility: noteVisibility("visibility").notNull().default("privada"),
  pinned: boolean("pinned").notNull().default(false),
  ...withUpdated,
});

export const noteShares = pgTable(
  "note_shares",
  {
    noteId: uuid("note_id")
      .notNull()
      .references(() => notes.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.noteId, t.userId] })],
);

/** Conversa da mesa: só membros leem e escrevem; chega ao vivo pelo Realtime. */
export const campaignMessages = pgTable("campaign_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  campaignId: uuid("campaign_id")
    .notNull()
    .references(() => campaigns.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").notNull(),
  body: text("body").notNull(),
  ...timestamps,
});

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

export const libraryAudience = pgEnum("library_audience", ["todos", "mestres"]);

/** Quem pode escrever na biblioteca. Concedido pelo SQL Editor, nunca pela API. */
export const libraryEditors = pgTable("library_editors", {
  userId: uuid("user_id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const libraryBooks = pgTable("library_books", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  audience: libraryAudience("audience").notNull().default("todos"),
  position: integer("position").notNull().default(0),
  ...withUpdated,
});

export const libraryPages = pgTable("library_pages", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookId: uuid("book_id")
    .notNull()
    .references(() => libraryBooks.id, { onDelete: "cascade" }),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  /** Markdown, renderizado sem HTML cru. */
  body: text("body").notNull().default(""),
  audience: libraryAudience("audience").notNull().default("todos"),
  position: integer("position").notNull().default(0),
  updatedBy: uuid("updated_by"),
  /** tsvector gerado pelo banco (título com peso A, texto com peso B). */
  search: tsvector("search"),
  ...withUpdated,
});

export type CampaignRole = (typeof campaignRole.enumValues)[number];
export type CharacterStatus = (typeof characterStatus.enumValues)[number];
export type NoteVisibility = (typeof noteVisibility.enumValues)[number];
export type Campaign = typeof campaigns.$inferSelect;
export type Character = typeof characters.$inferSelect;
export type Note = typeof notes.$inferSelect;
export type CampaignMessage = typeof campaignMessages.$inferSelect;
export type LibraryAudience = (typeof libraryAudience.enumValues)[number];
export type LibraryBook = typeof libraryBooks.$inferSelect;
export type LibraryPage = typeof libraryPages.$inferSelect;
