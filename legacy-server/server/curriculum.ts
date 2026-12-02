import { db } from '../db/index.ts';
import { lessons } from '../db/schema.ts';
import { gt } from 'drizzle-orm';
import {
  WEEKLY_B2_C1_LESSONS,
  FAMOUS_SCREENPLAY_ANALYSES,
} from '../data/curriculumData.ts';

export { FAMOUS_SCREENPLAY_ANALYSES };

let seeded = false;

export async function ensureLessonsSeeded() {
  if (seeded) return;
  try {
    // Upsert the 12 weekly B2 -> C1 lessons (1 topic per week)
    for (const seed of WEEKLY_B2_C1_LESSONS) {
      await db
        .insert(lessons)
        .values({
          orderNum: seed.orderNum,
          level: seed.level,
          topicUk: seed.topicUk,
          grammarTopicUk: seed.grammarTopicUk,
          grammarExplanationUk: seed.grammarExplanationUk,
          examplesJson: seed.examplesJson,
          targetWordsJson: seed.targetWordsJson,
          isCheckpoint: seed.isCheckpoint,
        })
        .onConflictDoUpdate({
          target: lessons.orderNum,
          set: {
            level: seed.level,
            topicUk: seed.topicUk,
            grammarTopicUk: seed.grammarTopicUk,
            grammarExplanationUk: seed.grammarExplanationUk,
            examplesJson: seed.examplesJson,
            targetWordsJson: seed.targetWordsJson,
            isCheckpoint: seed.isCheckpoint,
          },
        });
    }
    // Remove old A1..B2 40-lesson rows (> 12) so curriculum stays purely B2 -> C1 weekly
    await db.delete(lessons).where(gt(lessons.orderNum, WEEKLY_B2_C1_LESSONS.length));
    seeded = true;
  } catch (err) {
    console.error('Failed to seed B2->C1 weekly lessons:', err);
  }
}
