import { FC, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Autocomplete, TextField } from '@mui/material';

import {
  parentsOf,
  PeoplePick,
  Person,
  pickParent,
  studentsOf,
} from './people';

import './people-filter.styles.scss';

interface PeopleFilterProps {
  people: Person[];
  value: PeoplePick;
  onChange: (value: PeoplePick) => void;
  /** Only the parent field (the page has its own way to find a student) */
  parentOnly?: boolean;
}

/**
 * A tutor's filter by parent and by student, the same on every page:
 * picking a parent leaves only their children to pick from.
 */
const PeopleFilter: FC<PeopleFilterProps> = ({
  people,
  value,
  onChange,
  parentOnly = false,
}) => {
  const { t } = useTranslation();
  const parents = useMemo(() => parentsOf(people), [people]);
  const students = useMemo(
    () => studentsOf(people, value.familyId),
    [people, value.familyId],
  );

  return (
    <div className="people-filter">
      {!parentOnly && (
        <Autocomplete
          className="people-filter__field"
          size="small"
          options={students}
          value={people.find((p) => p.id === value.studentId) ?? null}
          onChange={(_, student) =>
            onChange({ ...value, studentId: student?.id })
          }
          getOptionLabel={(option) => option.name}
          getOptionKey={(option) => option.id}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          noOptionsText={t('PEOPLE_FILTER.NO_STUDENTS')}
          renderInput={(params) => (
            <TextField {...params} label={t('PEOPLE_FILTER.STUDENT')} />
          )}
        />
      )}
      <Autocomplete
        className="people-filter__field"
        size="small"
        options={parents}
        value={parents.find((p) => p.familyId === value.familyId) ?? null}
        onChange={(_, parent) =>
          onChange(pickParent(people, value, parent?.familyId))
        }
        getOptionLabel={(option) => option.name}
        getOptionKey={(option) => option.familyId}
        isOptionEqualToValue={(a, b) => a.familyId === b.familyId}
        noOptionsText={t('PEOPLE_FILTER.NO_PARENTS')}
        renderOption={({ key, ...props }, option) => (
          <li key={key} {...props}>
            <span className="people-filter__parent">
              <span>{option.name}</span>
              <span className="people-filter__children">
                {option.children.join(' · ')}
              </span>
            </span>
          </li>
        )}
        renderInput={(params) => (
          <TextField {...params} label={t('PEOPLE_FILTER.PARENT')} />
        )}
      />
    </div>
  );
};

export default PeopleFilter;
