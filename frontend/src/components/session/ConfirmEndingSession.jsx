import { Dialog } from '../ui/index.jsx';

export default function ConfirmEndingSession({
  open, workoutName, onCancel, onEnd, returnFocusRef,
}) {
  return (
    <Dialog
      open={open}
      title="Confirm Ending a Session"
      onClose={onCancel}
      primaryAction={{ label: 'End session', onClick: onEnd }}
      returnFocusRef={returnFocusRef}
    >
      <p className="dialog-body">
        End <strong>{workoutName}</strong> now? Only the time you actually exercised will be added
        to your activity.
      </p>
    </Dialog>
  );
}
