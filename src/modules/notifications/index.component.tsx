import type { FC } from 'react';
import { useTranslation } from 'react-i18next';

import { useRtlClass } from '../../assets/utils/utils';
import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { inStaffView } from '../../lib/staff-view';
import NotificationList from '../../component/notifications/notification-list.component';
import SoundsAndPopUps from '../../component/notifications/sounds-and-pop-ups.component';
import { useOpenNotification } from '../../component/notifications/use-open-notification';

import './notifications.styles.scss';

/** /notifications: the bell's list as a page */
const Notifications: FC = () => {
  const { t } = useTranslation();
  const rtlClass = useRtlClass();
  const isTutor = useAppSelector(selectCurrentUser)?.type === 'Tutor';
  const open = useOpenNotification();

  return (
    <div className={`notifications-page ${rtlClass}`}>
      <div className="container notifications-page__container">
        <section className="notifications-page__card">
          <NotificationList
            title={
              <h1 className="notifications-page__title">
                {t('NOTIFICATIONS.TITLE')}
              </h1>
            }
            onOpen={open}
          />
          {!inStaffView() && <SoundsAndPopUps isTutor={isTutor} />}
        </section>
      </div>
    </div>
  );
};

export default Notifications;
