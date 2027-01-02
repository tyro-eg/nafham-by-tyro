import { useMemo } from 'react';

import type { FamilyChild } from '../../hooks/useFamily';
import { useTrialFollowUps } from '../../hooks/usePurchases';
import { useTrialAllowance, useTrialRequests } from '../../hooks/useTrial';
import { useWaitingCourses } from '../../hooks/useWaitingCourses';
import { trialStage, type TrialStage } from './trial-stage';

export interface ChildTrial {
  child: FamilyChild;
  state: TrialStage;
}

/**
 * One row per child with no course yet; empty until everything is known.
 * While `loading`, hold back what the rows would replace, or it shows first.
 */
export const useTrialCards = (children: FamilyChild[] | undefined) => {
  const enabled = !!children?.length;
  const requests = useTrialRequests({ allChildren: true, enabled });
  const followUps = useTrialFollowUps(enabled);
  const allowance = useTrialAllowance(enabled);
  const waiting = useWaitingCourses(enabled);

  const loading = [requests, followUps, allowance, waiting].some(
    (query) => query.isLoading,
  );

  const rows = useMemo<ChildTrial[]>(() => {
    // Without the requests or the paid courses it could offer a trial that
    // is already asked for, or to a child who has a course
    if (!children || !requests.data || !waiting.data || !allowance.data)
      return [];
    if (followUps.isLoading) return [];
    const facts = {
      requests: requests.data,
      followUps: followUps.data ?? [],
      allowance: allowance.data,
      waitingFor: waiting.data.map((course) => course.student_id),
    };
    return children.flatMap((child) => {
      const state = trialStage(child, facts);
      return state ? [{ child, state }] : [];
    });
  }, [
    children,
    requests.data,
    followUps.data,
    followUps.isLoading,
    allowance.data,
    waiting.data,
  ]);

  return {
    rows,
    loading,
    /** First names of the children who can still book theirs */
    toBook: rows.flatMap(({ child, state }) =>
      state.stage === 'book' ? [child.first_name] : [],
    ),
    /** What these cards already show, for the lists below to leave out */
    followUpIds: rows.flatMap(({ state }) =>
      state.stage === 'done' ? [state.followUp.session_id] : [],
    ),
    requestIds: rows.flatMap(({ state }) =>
      state.stage === 'sent' ? [state.request.id] : [],
    ),
  };
};
