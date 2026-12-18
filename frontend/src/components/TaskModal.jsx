import { useEffect, useState } from 'react';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '../utils/dateUtils';
import { getApiErrorMessage } from '../utils/validation';
import Modal from './Modal';

function parseTagsInput(value) {
  const seen = new Set();
  const result = [];
  for (const part of value.split(',')) {
    const clean = part.trim().toLowerCase();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }
  return result;
}

export default function TaskModal({
  isOpen,
  task,
  defaultDueDate = '',
  onClose,
  onSave,
}) {
  const isEditing = Boolean(task);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('medium');
  const [tagsInput, setTagsInput] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [titleError, setTitleError] = useState('');
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    setTitle(task?.title || '');
    setDescription(task?.description || '');
    setPriority(task?.priority || 'medium');
    setTagsInput(Array.isArray(task?.tags) ? task.tags.join(', ') : '');
    setDueDate(task ? toDateTimeLocalValue(task.dueDate) : defaultDueDate || '');
    setTitleError('');
    setApiError('');
    setSubmitting(false);
  }, [isOpen, task, defaultDueDate]);

  const previewTags = parseTagsInput(tagsInput);

  function removePreviewTag(tagToRemove) {
    const remaining = previewTags.filter((t) => t !== tagToRemove);
    setTagsInput(remaining.join(', '));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setApiError('');

    if (!title.trim()) {
      setTitleError('Title is required.');
      return;
    }

    setTitleError('');
    setSubmitting(true);

    try {
      await onSave({
        title: title.trim(),
        description: description.trim(),
        priority,
        tags: parseTagsInput(tagsInput),
        dueDate: fromDateTimeLocalValue(dueDate),
      });
      onClose();
    } catch (err) {
      setApiError(
        getApiErrorMessage(
          err,
          isEditing ? 'Failed to update task.' : 'Failed to create task.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      titleId="task-modal-title"
      title={isEditing ? 'Edit Task' : 'Add Task'}
      onClose={onClose}
      disableClose={submitting}
    >
      {apiError && (
        <div className="alert alert-error" role="alert">
          {apiError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="form" noValidate>
        <div className="field">
          <label htmlFor="task-title">Title</label>
          <input
            id="task-title"
            data-autofocus="true"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (titleError) setTitleError('');
              if (apiError) setApiError('');
            }}
            placeholder="e.g., Finish quarterly report"
            disabled={submitting}
            aria-invalid={Boolean(titleError)}
            aria-describedby={titleError ? 'task-title-error' : undefined}
            className={titleError ? 'input-error' : undefined}
          />
          {titleError && (
            <span id="task-title-error" className="field-error" role="alert">
              {titleError}
            </span>
          )}
        </div>

        <div className="field">
          <label htmlFor="task-description">Description</label>
          <textarea
            id="task-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional notes or details"
            disabled={submitting}
          />
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="task-priority">Priority</label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              disabled={submitting}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="task-due-date">Due date &amp; time</label>
            <input
              id="task-due-date"
              type="datetime-local"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              disabled={submitting}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="task-tags">Tags (comma-separated)</label>
          <input
            id="task-tags"
            type="text"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="e.g., work, personal, urgent"
            disabled={submitting}
          />
          {previewTags.length > 0 && (
            <div className="modal-tags-preview" aria-label="Tag preview">
              {previewTags.map((tag) => (
                <span key={tag} className="tag-chip tag-chip-removable">
                  <span>#{tag}</span>
                  <button
                    type="button"
                    className="tag-chip-remove"
                    onClick={() => removePreviewTag(tag)}
                    disabled={submitting}
                    aria-label={`Remove tag ${tag}`}
                  >
                    &times;
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={submitting}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting
              ? isEditing
                ? 'Saving...'
                : 'Adding...'
              : isEditing
                ? 'Save Changes'
                : 'Add Task'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
