import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '../utils/validation';

export default function ConfirmDeleteModal({ task, onClose, onConfirm }) {
  const [deleting, setDeleting] = useState(false);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    if (!task) return;
    setDeleting(false);
    setApiError('');
  }, [task]);

  useEffect(() => {
    if (!task) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !deleting) {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [task, deleting, onClose]);

  if (!task) return null;

  async function handleConfirm() {
    setApiError('');
    setDeleting(true);
    try {
      await onConfirm(task._id);
      onClose();
    } catch (err) {
      setApiError(getApiErrorMessage(err, 'Failed to delete task.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={() => {
        if (!deleting) onClose();
      }}
    >
      <div
        className="modal-card modal-card-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="delete-modal-title">Delete Task</h2>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            disabled={deleting}
            aria-label="Close modal"
          >
            &times;
          </button>
        </div>

        {apiError && (
          <div className="alert alert-error" role="alert">
            {apiError}
          </div>
        )}

        <p className="confirm-text">
          Are you sure you want to delete <strong>{task.title}</strong>? This action
          cannot be undone.
        </p>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={deleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={handleConfirm}
            disabled={deleting}
          >
            {deleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
