/* =========================================================================
 * BUILT-IN EXAM PACK VIEW REGISTRY (IMPORTED ONLY BY 15-bootstrap.ts)
 * Register optional interactive view controllers for built-in packs here.
 * ========================================================================= */
import type {
  ExamPackViewContext,
  ExamPackViewController,
  ExamPackViewFactory
} from '../ts/types/index';
import { EXAM_CATALOG } from './_catalog';
import { createCatPackView } from './mba-india/cat-99/view';
import { createXatPackView } from './mba-india/xat-2027/view';

const PACK_VIEW_FACTORIES: Readonly<Record<string, ExamPackViewFactory>> = Object.freeze({
  xat: createXatPackView,
  cat: createCatPackView
});

export function createRegisteredPackViews(
  ctx: ExamPackViewContext
): readonly ExamPackViewController[] {
  const controllers: ExamPackViewController[] = [];
  for (const pack of EXAM_CATALOG) {
    const factory = PACK_VIEW_FACTORIES[pack.id];
    if (factory) controllers.push(factory(ctx));
  }
  return Object.freeze(controllers);
}
