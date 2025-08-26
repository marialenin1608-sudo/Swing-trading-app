import { pgTable, serial, varchar, timestamp, boolean, integer, decimal, text, json } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: varchar('email', { length: 255 }).unique().notNull(),
  password: varchar('password', { length: 255 }).notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  plan: varchar('plan', { length: 50 }).default('free'),
  isAdmin: boolean('is_admin').default(false),
  remainingAnalyses: integer('remaining_analyses').default(3),
  paymentStatus: varchar('payment_status', { length: 50 }).default('pending'),
  subscriptionEnd: timestamp('subscription_end'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const signals = pgTable('signals', {
  id: serial('id').primaryKey(),
  symbol: varchar('symbol', { length: 10 }).notNull(),
  pattern: varchar('pattern', { length: 50 }).notNull(),
  entry: decimal('entry', { precision: 10, scale: 2 }).notNull(),
  target: decimal('target', { precision: 10, scale: 2 }).notNull(),
  stop: decimal('stop', { precision: 10, scale: 2 }).notNull(),
  score: integer('score').notNull(),
  status: varchar('status', { length: 20 }).default('active'),
  analysis: text('analysis'),
  timestamp: timestamp('timestamp').defaultNow(),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  userEmail: varchar('user_email', { length: 255 }).notNull(),
  userName: varchar('user_name', { length: 255 }).notNull(),
  plan: varchar('plan', { length: 50 }).notNull(),
  amount: decimal('amount', { precision: 10, scale: 2 }).notNull(),
  status: varchar('status', { length: 20 }).default('pending'),
  reference: varchar('reference', { length: 100 }).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  processedAt: timestamp('processed_at'),
});

export const activities = pgTable('activities', {
  id: serial('id').primaryKey(),
  type: varchar('type', { length: 50 }).notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description').notNull(),
  timestamp: timestamp('timestamp').defaultNow(),
});