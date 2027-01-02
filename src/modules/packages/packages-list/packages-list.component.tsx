import { FC, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Avatar, Button, Skeleton } from '@mui/material';
import { AddShoppingCartRounded, Inventory } from '@mui/icons-material';

import { useInfinitePackages } from '../../../hooks/usePackages';
import { useActiveChild, useFamily } from '../../../hooks/useFamily';
import {
  mergeWaiting,
  useWaitingCourses,
  type WaitingCourse,
} from '../../../hooks/useWaitingCourses';
import { useAppSelector } from '../../../redux/store';
import { selectCurrentUser } from '../../../redux/user/user.selectors';
import type { Package } from '../../../assets/types';

import { groupCourses, groupHours } from './group-courses';
import PackageListCard from './packages-list-card/packages-list-card.component';
import WaitingCourseCard from './packages-list-card/waiting-course-card.component';
import RenewDialog from '../../payments/renew-dialog.component';
import RenewAllSheet from '../../payments/renew-all-sheet.component';
import RenewAllBanner from '../../payments/renew-all-banner.component';
import OpenPaymentBanner from '../../payments/open-payment-banner.component';
import RequestSessionsModal from '../../../modals/request-sessions-modal/request-sessions-modal.component';

import './packages-list.styles.scss';
import { hoursLeft } from '../../../lib/package-hours';

const PAGE = 50;

/**
 * Every course of the viewer, loaded in full: first those paid for that wait
 * for their tutor (in yellow), then the packages. A parent looking at all
 * the children sees one group per child, in the family's colours.
 */
const PackagesList: FC = () => {
  const { t } = useTranslation();
  const currentUser = useAppSelector(selectCurrentUser);
  const isParent = currentUser?.type === 'Parent';
  const family = useFamily(isParent);

  // Who renews: a parent or an adult student pays; a child with a login asks the parent
  const renewal: 'renew' | 'ask_parent' | undefined = isParent
    ? 'renew'
    : currentUser?.type === 'Student'
      ? currentUser.family_id
        ? 'ask_parent'
        : 'renew'
      : undefined;
  // `?renew=<package id>` (the return page's "Try again") opens the dialog at
  // once; `?renew=all` opens the renew-all sheet
  const [searchParams, setSearchParams] = useSearchParams();
  const [renewing, setRenewing] = useState<number | null>(() => {
    const id = Number(searchParams.get('renew'));
    return id > 0 ? id : null;
  });
  const [renewingAll, setRenewingAll] = useState(
    () => searchParams.get('renew') === 'all' && renewal === 'renew',
  );
  const dropParam = () => {
    if (searchParams.has('renew')) {
      searchParams.delete('renew');
      setSearchParams(searchParams, { replace: true });
    }
  };
  const closeRenew = () => {
    setRenewing(null);
    dropParam();
  };
  const closeRenewAll = () => {
    setRenewingAll(false);
    dropParam();
  };
  // A package that cannot be renewed online: ask the office for hours instead
  const [requesting, setRequesting] = useState(false);
  const requestInstead = () => {
    closeRenew();
    closeRenewAll();
    setRequesting(true);
  };
  const requestModal = requesting && (
    <RequestSessionsModal
      handleClose={() => setRequesting(false)}
      defaultKind="more_hours"
    />
  );
  const sheet = renewal === 'renew' && (
    <>
      <OpenPaymentBanner />
      <RenewAllBanner onOpen={() => setRenewingAll(true)} />
      {renewingAll && (
        <RenewAllSheet
          onClose={closeRenewAll}
          onRequestInstead={requestInstead}
          onRenewOne={(packageId) => {
            setRenewingAll(false);
            setRenewing(packageId);
          }}
        />
      )}
    </>
  );
  const cardProps = {
    renewal,
    onRenew: (pkg: Package) => setRenewing(pkg.id),
  };

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
  } = useInfinitePackages(PAGE);

  // Pull every page: the groups need the whole list
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const packages = useMemo(
    () =>
      (data?.pages.flatMap((page) => page.data) ?? []).filter(
        (pkg) => pkg && pkg.id,
      ),
    [data],
  );

  // Paid for, with no tutor yet: every child's in one answer, so the chosen
  // child's are picked here
  const { childId } = useActiveChild(family.data?.children);
  const waitingQuery = useWaitingCourses(renewal !== undefined);
  const waiting = useMemo(
    () =>
      mergeWaiting(
        (waitingQuery.data ?? []).filter(
          (course) =>
            !isParent || !Number(childId) || course.student_id === childId,
        ),
      ),
    [waitingQuery.data, isParent, childId],
  );
  const waitingCards = (courses: WaitingCourse[]) =>
    courses.map((course) => (
      <WaitingCourseCard
        key={`waiting-${course.id}`}
        course={course}
        showStudent={isParent}
      />
    ));

  const renewingPackage = packages.find((pkg) => pkg.id === renewing);
  const renewingHours = renewingPackage
    ? hoursLeft(renewingPackage)
    : undefined;
  const renewingType = renewingPackage?.package_type;
  // Buying with another tutor starts on the board the course was learnt for
  const renewingExamBoard = renewingPackage?.grade_subject?.exam_board?.id;

  const groups = useMemo(
    () =>
      isParent
        ? groupCourses(family.data?.children ?? [], packages, waiting)
        : null,
    [isParent, family.data, packages, waiting],
  );

  // Nor is "No courses yet" said without knowing of a paid one
  if (isError || (packages.length === 0 && waitingQuery.isLoadingError)) {
    return (
      <>
        {waiting.length > 0 && (
          <div className="pk-grid">{waitingCards(waiting)}</div>
        )}
        <div className="no-packages">
          <Inventory />
          <p className="title">{t('MYPACKAGES.ERROR_TITLE')}</p>
          <p className="subtitle">{t('MYPACKAGES.ERROR_SUBTITLE')}</p>
        </div>
      </>
    );
  }

  // The courses don't wait for a paid list that fails and is asked for again
  const waitingLoads =
    waitingQuery.isLoading &&
    (packages.length === 0 || waitingQuery.failureCount === 0);
  if (isLoading || waitingLoads) {
    return (
      <div className="pk-grid">
        {[0, 1, 2].map((i) => (
          <Skeleton
            key={i}
            variant="rounded"
            height={360}
            sx={{ borderRadius: '2rem' }}
          />
        ))}
      </div>
    );
  }

  if (packages.length === 0 && waiting.length === 0) {
    return (
      <div className="no-packages">
        <Inventory />
        <p className="title">{t('MYPACKAGES.NO_PACKAGES_TITLE')}</p>
        <p className="subtitle">{t('MYPACKAGES.NO_PACKAGES_SUBTITLE')}</p>
        {renewal === 'renew' && (
          <Button
            component={Link}
            to="/buy"
            variant="contained"
            startIcon={<AddShoppingCartRounded />}
          >
            {t('BUY.FIRST_COURSE')}
          </Button>
        )}
      </div>
    );
  }

  if (groups && groups.length > 1) {
    return (
      <div className="pk-groups">
        {sheet}
        {groups.map((group) => (
          <section
            key={group.id}
            className="pk-group"
            style={{ '--kid': group.color } as React.CSSProperties}
          >
            <header className="pk-group__head">
              <Avatar className="pk-group__avatar">{group.name[0]}</Avatar>
              <h2 className="pk-group__name">{group.name}</h2>
              <span className="pk-group__sum">
                {t('MYPACKAGES.GROUP.SUMMARY', {
                  count: group.packages.length + group.waiting.length,
                  hours: groupHours(group),
                })}
              </span>
            </header>
            <div className="pk-grid">
              {waitingCards(group.waiting)}
              {group.packages.map((pkg) => (
                <PackageListCard
                  key={pkg.id}
                  packageData={pkg}
                  color={group.color}
                  {...cardProps}
                />
              ))}
            </div>
          </section>
        ))}
        {renewing !== null && (
          <RenewDialog
            packageId={renewing}
            hoursLeft={renewingHours}
            packageType={renewingType}
            examBoardId={renewingExamBoard}
            onClose={closeRenew}
            onRequestInstead={requestInstead}
          />
        )}
        {requestModal}
      </div>
    );
  }

  const color = groups?.[0]?.color;
  return (
    <>
      {sheet}
      <div className="pk-grid">
        {waitingCards(waiting)}
        {packages.map((pkg) => (
          <PackageListCard
            key={pkg.id}
            packageData={pkg}
            color={color}
            {...cardProps}
          />
        ))}
      </div>
      {renewing !== null && (
        <RenewDialog
          packageId={renewing}
          hoursLeft={renewingHours}
          packageType={renewingType}
          examBoardId={renewingExamBoard}
          onClose={closeRenew}
          onRequestInstead={requestInstead}
        />
      )}
      {requestModal}
    </>
  );
};

export default PackagesList;
