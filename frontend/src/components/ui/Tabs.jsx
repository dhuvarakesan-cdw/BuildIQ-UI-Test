import { useId } from 'react';
import { Button } from './primitives.jsx';

export default function Tabs({ label, items, selected, onSelect }) {
  const groupId = useId();

  function handleKeyDown(event, index) {
    const last = items.length - 1;
    let nextIndex;

    switch (event.key) {
      case 'ArrowLeft':
        nextIndex = index === 0 ? last : index - 1;
        break;
      case 'ArrowRight':
        nextIndex = index === last ? 0 : index + 1;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = last;
        break;
      default:
        return;
    }

    event.preventDefault();
    event.currentTarget.parentElement.querySelectorAll('[role="tab"]')[nextIndex].focus();
    onSelect(items[nextIndex].id);
  }

  return (
    <>
      <div className="chips" role="tablist" aria-label={label}>
        {items.map(({ id, label: tabLabel }, index) => (
          <Button
            key={id}
            id={`${groupId}-tab-${id}`}
            className="chip"
            role="tab"
            aria-selected={id === selected}
            aria-pressed={id === selected}
            aria-controls={`${groupId}-panel-${id}`}
            tabIndex={id === selected ? 0 : -1}
            onClick={() => onSelect(id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            {tabLabel}
          </Button>
        ))}
      </div>
      {items.map(({ id, content }) => (
        <div
          key={id}
          id={`${groupId}-panel-${id}`}
          role="tabpanel"
          aria-labelledby={`${groupId}-tab-${id}`}
          hidden={id !== selected}
          tabIndex={0}
        >
          {content}
        </div>
      ))}
    </>
  );
}
