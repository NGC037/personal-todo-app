import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '../utils/validation';
import Modal from './Modal';

export default function ConfirmDeleteModal({
  task,
  bulkCount = 0,
  onClose,
  onConfirm,
}) {
  const isOpen = Boolean(task) || bulkCount > 0;
  const [deleting, setDeleting] = useState(false);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setDeleting(false);
    setApiError('');
  }, [isOpen, task, bulkCount]);

  async function handleConfirm() {
    setApiError('');
    setDeleting(true);
    try {
      await onConfirm(task ? task._id : null);
      onClose();
    } catch (err) {
      setApiError(
        getApiErrorMessage(
          err,
          bulkCount > 0 ? 'Failed to delete selected tasks.' : 'Failed to delete task.'
        )
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      titleId="delete-modal-title"
      title={bulkCount > 0 ? `Delete ${bulkCount} Tasks` : 'Delete Task'}
      onClose={onClose}
      disableClose={deleting}
      size="sm"
    >
      {apiError && (
        <div className="alert alert-error" role="alert">
          {apiError}
        </div>
      )}

      <p className="confirm-text">
        {bulkCount > 0 ? (
          <>
            Are you sure you want to delete <strong>{bulkCount}</strong> selected task
            {bulkCount === 1 ? '' : 's'}? This action cannot be undone.
          </>
        ) : (
          <>
            Are you sure you want to delete <strong>{task?.title}</strong>?
          </>
        )}
      </p>

      <div className="modal-actions">
        <button
          type="button"
          className="btn btn-secondary"
          data-autofocus="true"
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
    </Modal>
  );
}
