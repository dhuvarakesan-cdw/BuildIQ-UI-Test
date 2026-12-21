import { ActivityFormDialog } from './LogActivity.jsx';

const goalFields = [
  { name: 'move', label: 'Move (kcal)' },
  { name: 'exercise', label: 'Exercise (min)' },
  { name: 'stand', label: 'Stand (hr)' },
];

export default function EditDailyGoals({ targets, store, onClose, returnFocusRef }) {
  return (
    <ActivityFormDialog title="Edit Daily Goals" saveLabel="Save goals" fields={goalFields}
      description="Change your targets without changing recorded activity. Stand uses sample data only."
      initialValues={targets}
      onSave={(values) => store.dispatch({ type: 'set-targets', targets: values })}
      onClose={onClose} returnFocusRef={returnFocusRef} />
  );
}
