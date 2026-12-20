import { FC } from 'react';
import { useTranslation } from 'react-i18next';

interface NavBadgeProps {
  count: number;
  /** What the count means, for screen readers */
  label?: string;
  className: string;
}

/** How many things wait somewhere: nothing when none, 99+ past 99 */
const NavBadge: FC<NavBadgeProps> = ({ count, label, className }) => {
  const { t } = useTranslation();
  if (count <= 0) return null;
  return (
    <span
      className={className}
      aria-label={label ?? t('NAVIGATION.WAITING', { count })}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
};

export default NavBadge;
