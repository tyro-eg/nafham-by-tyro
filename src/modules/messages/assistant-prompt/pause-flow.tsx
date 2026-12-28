import { FC } from 'react';
import { useTranslation } from 'react-i18next';

import type { ChatPackage } from '../../../hooks/useChatAction';
import PauseForm from '../../../component/pause-form/pause-form.component';
import { usePauseForm } from '../../../component/pause-form/usePauseForm';
import { SubmitRow, type FlowProps } from './primitives';

export interface PackageFlowProps extends FlowProps {
  pkg: ChatPackage;
}

/** Pause the lessons: the first and last day and why, the form of My courses */
const PauseFlow: FC<PackageFlowProps> = ({
  pkg,
  headers,
  onDone,
  onRefused,
}) => {
  const { t } = useTranslation();
  const form = usePauseForm({
    packageId: pkg.id,
    headers,
    onDone: () => onDone(t('SESSION_CHANGES.CHAT.PROMPT.DONE_PAUSE')),
    onRefused,
  });

  return (
    <>
      <PauseForm form={form} />
      {form.limits.data && (
        <SubmitRow
          label={t('SESSION_CHANGES.CHAT.PROMPT.SEND_PAUSE')}
          onSubmit={form.submit}
          pending={form.sending}
          disabled={!form.ready}
        />
      )}
    </>
  );
};

export default PauseFlow;
