import { FC, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ListItemIcon, ListItemText, Menu, MenuItem } from '@mui/material';
import { AddRounded } from '@mui/icons-material';

import { NavStart } from './nav-config';
import { pageMatch } from './nav-sections';

interface NewCourseMenuProps {
  starts: NavStart[];
  /** The sidebar is folded to icons: the label shows as a tooltip */
  collapsed: boolean;
  /** Called when a choice is made, to close the phone drawer */
  onChoose: () => void;
}

/**
 * One "New course" button instead of "Book a free trial" and "Buy a
 * course": it asks which. With a single way (a family's child, who can
 * only try), it goes straight there.
 */
const NewCourseMenu: FC<NewCourseMenuProps> = ({
  starts,
  collapsed,
  onChoose,
}) => {
  const { t } = useTranslation();
  const location = useLocation();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  if (starts.length === 0) return null;

  const label = t('NAVIGATION.NEW_COURSE.BUTTON');
  const active = starts.some(
    (s) => pageMatch({ to: s.to, label: s.title }, location.pathname) > 0,
  );
  const className = `side-layout__browse side-layout__new${
    active ? ' side-layout__browse--active' : ''
  }`;
  const content = (
    <>
      <AddRounded />
      <span>{label}</span>
    </>
  );

  if (starts.length === 1) {
    return (
      <div className="side-layout__starts">
        <Link
          to={starts[0].to}
          title={collapsed ? label : undefined}
          onClick={onChoose}
          className={className}
        >
          {content}
        </Link>
      </div>
    );
  }

  return (
    <div className="side-layout__starts">
      <button
        type="button"
        title={collapsed ? label : undefined}
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        onClick={(e) => setAnchor(e.currentTarget)}
        className={className}
      >
        {content}
      </button>
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        slotProps={{ paper: { className: 'side-layout__popup' } }}
      >
        {starts.map((item) => (
          <MenuItem
            key={item.to}
            component={Link}
            to={item.to}
            onClick={() => {
              setAnchor(null);
              onChoose();
            }}
            className="side-layout__popup-item"
          >
            <ListItemIcon>{item.icon}</ListItemIcon>
            <ListItemText primary={item.title} secondary={item.text} />
          </MenuItem>
        ))}
      </Menu>
    </div>
  );
};

export default NewCourseMenu;
