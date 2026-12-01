/**
 * Web server functions for the shared dashboard.
 *
 * Thin wrappers over `./together.server` — the same functions the REST API
 * calls — so the browser and the Android app can never drift apart.
 */
import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import {
  addTask,
  answerQuestion,
  loadTogether,
  removeTask,
  saveCheckIn,
  saveDates,
  setTaskDone,
} from "./together.server";
import type { TogetherState } from "./types";

export const getTogether = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<TogetherState> => {
    const sql = await getSql();
    return loadTogether(sql, context.userId);
  });

type CheckInInput = { mood: string; note?: string };

export const togetherCheckIn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: CheckInInput): CheckInInput => ({
    mood: String(input?.mood ?? ""),
    note: String(input?.note ?? ""),
  }))
  .handler(async ({ context, data }): Promise<TogetherState> => {
    const sql = await getSql();
    return saveCheckIn(sql, context.userId, data);
  });

type TaskInput = { title: string };

export const togetherAddTask = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: TaskInput): TaskInput => ({ title: String(input?.title ?? "") }))
  .handler(async ({ context, data }): Promise<TogetherState> => {
    const sql = await getSql();
    return addTask(sql, context.userId, data);
  });

type TaskDoneInput = { id: number; done: boolean };

export const togetherSetTask = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: TaskDoneInput): TaskDoneInput => {
    const id = Number(input?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("That to-do is gone.");
    return { id, done: Boolean(input?.done) };
  })
  .handler(async ({ context, data }): Promise<TogetherState> => {
    const sql = await getSql();
    return setTaskDone(sql, context.userId, data.id, data.done);
  });

type TaskRemoveInput = { id: number };

export const togetherRemoveTask = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: TaskRemoveInput): TaskRemoveInput => {
    const id = Number(input?.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error("That to-do is gone.");
    return { id };
  })
  .handler(async ({ context, data }): Promise<TogetherState> => {
    const sql = await getSql();
    return removeTask(sql, context.userId, data.id);
  });

type DatesInput = {
  meetingAt?: string | null;
  meetingTitle?: string;
  occasionAt?: string | null;
  occasionTitle?: string;
};

export const togetherSaveDates = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: DatesInput): DatesInput => ({
    meetingAt: input?.meetingAt ? String(input.meetingAt) : null,
    meetingTitle: String(input?.meetingTitle ?? ""),
    occasionAt: input?.occasionAt ? String(input.occasionAt) : null,
    occasionTitle: String(input?.occasionTitle ?? ""),
  }))
  .handler(async ({ context, data }): Promise<TogetherState> => {
    const sql = await getSql();
    return saveDates(sql, context.userId, data);
  });

type AnswerInput = { answer: string };

export const togetherAnswer = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: AnswerInput): AnswerInput => ({ answer: String(input?.answer ?? "") }))
  .handler(async ({ context, data }): Promise<TogetherState> => {
    const sql = await getSql();
    return answerQuestion(sql, context.userId, data);
  });
