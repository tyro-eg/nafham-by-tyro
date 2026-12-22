import { FC, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Avatar,
  Divider,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
} from '@mui/material';
import {
  LanguageRounded,
  LogoutRounded,
  UnfoldMoreRounded,
} from '@mui/icons-material';

import { NavAccountLink } from './nav-config';

interface AccountMenuProps {
  name: string;
  initials: string;
  avatar?: string;
  role: string;
  links: NavAccountLink[];
  onSignOut: () => void;
  /** Called when a link is chosen, to close the phone drawer */
  onChoose: () => void;
}

/**
 * The account button at the bottom of the sidebar. Its menu holds the
 * profile and settings, the other language, and log out.
 */
const AccountMenu: FC<AccountMenuProps> = ({
  name,
  initials,
  avatar,
  role,
  links,
  onSignOut,
  onChoose,
}) => {
  const { t, i18n } = useTranslation();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = () => setAnchor(null);
  const otherLanguage = i18n.language === 'ar' ? 'en' : 'ar';

  return (
    <div className="side-layout__account">
      <button
        type="button"
        className="side-layout__account-link"
        aria-label={t('NAVIGATION.ACCOUNT_MENU')}
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        onClick={(e) => setAnchor(e.currentTarget)}
      >
        <Avatar src={avatar} alt={name} className="side-layout__avatar">
          {initials}
        </Avatar>
        <span className="side-layout__who">
          <span className="side-layout__name">{name}</span>
          <span className="side-layout__role">{role}</span>
        </span>
        <UnfoldMoreRounded className="side-layout__more" />
      </button>
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={close}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        slotProps={{ paper: { className: 'side-layout__popup' } }}
      >
        {links.map((item) => (
          <MenuItem
            key={item.to}
            component={Link}
            to={item.to}
            onClick={() => {
              close();
              onChoose();
            }}
            className="side-layout__popup-item"
          >
            <ListItemIcon>{item.icon}</ListItemIcon>
            <ListItemText primary={item.label} />
          </MenuItem>
        ))}
        <MenuItem
          onClick={() => {
            close();
            i18n.changeLanguage(otherLanguage);
          }}
          className="side-layout__popup-item"
          lang={otherLanguage}
        >
          <ListItemIcon>
            <LanguageRounded />
          </ListItemIcon>
          <ListItemText
            primary={otherLanguage === 'ar' ? 'العربية' : 'English'}
          />
        </MenuItem>
        <Divider />
        <MenuItem
          onClick={() => {
            close();
            onSignOut();
          }}
          className="side-layout__popup-item side-layout__popup-item--out"
        >
          <ListItemIcon>
            <LogoutRounded />
          </ListItemIcon>
          <ListItemText primary={t('HEADER.USER.LOGOUT')} />
        </MenuItem>
      </Menu>
    </div>
  );
};

export default AccountMenu;
