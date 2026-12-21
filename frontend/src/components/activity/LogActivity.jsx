import { useId, useState } from 'react';
import { ACTIVITY_TYPES } from '../../content/activityRules.js';
import { date } from '../../formats.js';
import { Dialog, Error } from '../ui/index.jsx';

const activityFields = [
  { name: 'activityType', label: 'Activity type', options: ACTIVITY_TYPES },
  { name: 'durationMinutes', label: 'Duration (min)' },
];

const optionalFields = [
  { name: 'steps', label: 'Steps (optional)', optional: true },
  { name: 'activeCalories', label: 'Active calories (kcal, optional)', optional: true },
];

function ActivityField({ field, formId, initialValue, error }) {
  const { name, label, options, optional } = field;
  const inputId = `${formId}-${name}`;
  const errorId = `${inputId}-error`;
  const inputProps = {
    id: inputId,
    name,
    className: 'input',
    required: !optional,
    defaultValue: initialValue ?? '',
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? errorId : undefined,
  };

  return (
    <div className="field">
      <label htmlFor={inputId}>{label}</label>
      {options ? (
        <select {...inputProps}>
          <option value="">Choose an activity</option>
          {Object.entries(options).map(([value, text]) => (
            <option key={value} value={value}>{text}</option>
          ))}
        </select>
      ) : (
        <input {...inputProps} type="number" inputMode="numeric" min={optional ? 0 : 1} step="1" />
      )}
      {error && <Error id={errorId}>{error}</Error>}
    </div>
  );
}

export function ActivityFormDialog({
  title, description, saveLabel, fields, pairedFields = [], initialValues = {}, onSave, onClose,
  returnFocusRef,
}) {
  const id = useId();
  const [defaults] = useState(initialValues);
  const [errors, setErrors] = useState({});

  function submit(event) {
    event.preventDefault();
    const { elements } = event.currentTarget;
    const allFields = [...fields, ...pairedFields];
    const values = Object.fromEntries(allFields.map(({ name }) => {
      const control = elements.namedItem(name);
      return [name, control.validity.badInput ? 'invalid' : control.value];
    }));
    const result = onSave(values);
    if (result.ok) {
      onClose();
      return;
    }

    const fieldErrors = result.fieldErrors ?? {};
    const firstInvalid = allFields.find(({ name }) => fieldErrors[name]);
    setErrors(firstInvalid ? fieldErrors : { form: 'Changes could not be saved.' });
    if (firstInvalid) elements.namedItem(firstInvalid.name).focus();
  }

  function renderField(field) {
    return (
      <ActivityField key={field.name} field={field} formId={id}
        initialValue={defaults[field.name]} error={errors[field.name]} />
    );
  }

  return (
    <Dialog open title={title} onClose={onClose} returnFocusRef={returnFocusRef}
      primaryAction={{ label: saveLabel, form: id }}>
      <p className="dialog-body">{description}</p>
      <form className="form-grid" id={id} noValidate onSubmit={submit}>
        {fields.map(renderField)}
        {pairedFields.length > 0 && (
          <div className="form-grid two">{pairedFields.map(renderField)}</div>
        )}
        {errors.form && <Error>{errors.form}</Error>}
      </form>
    </Dialog>
  );
}

export default function LogActivity({ today, store, onClose, returnFocusRef }) {
  return (
    <ActivityFormDialog title="Log Activity" saveLabel="Save activity" fields={activityFields}
      pairedFields={optionalFields}
      description={`Record activity for ${date(today)}. Steps and active calories are optional.`}
      onSave={(activity) => store.dispatch({ type: 'append-manual-activity', activity })}
      onClose={onClose} returnFocusRef={returnFocusRef} />
  );
}
