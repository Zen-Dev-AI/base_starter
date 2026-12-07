import { CreateTodoRequestSchema, type Todo } from '@repo/contracts/todos';
import { useForm } from '@tanstack/react-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { z } from 'zod';
import {
  createTodo,
  deleteTodo,
  todoKeys,
  todosQueryOptions,
  updateTodo,
} from '~/lib/todos';

const TodoFormSchema = CreateTodoRequestSchema.extend({
  description: z.string().trim().max(1000),
});

export const Route = createFileRoute('/todos')({
  component: TodosPage,
});

function formatError(error: unknown): string {
  if (typeof error === 'string') {
    return error;
  }
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as { message: unknown }).message === 'string'
  ) {
    return (error as { message: string }).message;
  }
  return 'Invalid value';
}

function TodosPage() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);

  const todosQuery = useQuery(todosQueryOptions());

  const createMutation = useMutation({
    mutationFn: createTodo,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: todoKeys.all });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, completed }: { id: string; completed: boolean }) =>
      updateTodo(id, { completed }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: todoKeys.all });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      title,
      description,
    }: {
      id: string;
      title: string;
      description: string | null;
    }) => updateTodo(id, { title, description }),
    onSuccess: async () => {
      setEditingId(null);
      await queryClient.invalidateQueries({ queryKey: todoKeys.all });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteTodo,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: todoKeys.all });
    },
  });

  const createForm = useForm({
    defaultValues: {
      title: '',
      description: '',
    },
    validators: {
      onSubmit: TodoFormSchema,
    },
    onSubmit: async ({ value }) => {
      await createMutation.mutateAsync({
        title: value.title,
        description: value.description.trim() || undefined,
      });
      createForm.reset();
    },
  });

  return (
    <section>
      <h1>Todos</h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void createForm.handleSubmit();
        }}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
          padding: '1rem',
          border: '1px solid #e2e8f0',
          borderRadius: '0.5rem',
          backgroundColor: '#ffffff',
          marginBottom: '1.5rem',
        }}
      >
        <createForm.Field name="title">
          {(field) => (
            <label
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.25rem',
              }}
            >
              <span>Title</span>
              <input
                name={field.name}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
                placeholder="What needs to be done?"
              />
              {field.state.meta.errors.length > 0 && (
                <span
                  role="alert"
                  style={{ color: '#dc2626', fontSize: '0.875rem' }}
                >
                  {field.state.meta.errors.map(formatError).join(', ')}
                </span>
              )}
            </label>
          )}
        </createForm.Field>

        <createForm.Field name="description">
          {(field) => (
            <label
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.25rem',
              }}
            >
              <span>Description (optional)</span>
              <textarea
                name={field.name}
                rows={2}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
                placeholder="Add details..."
              />
              {field.state.meta.errors.length > 0 && (
                <span
                  role="alert"
                  style={{ color: '#dc2626', fontSize: '0.875rem' }}
                >
                  {field.state.meta.errors.map(formatError).join(', ')}
                </span>
              )}
            </label>
          )}
        </createForm.Field>

        {createMutation.error && (
          <p role="alert" style={{ color: '#dc2626', margin: 0 }}>
            {createMutation.error.message}
          </p>
        )}

        <createForm.Subscribe
          selector={(state) => [state.canSubmit, state.isSubmitting] as const}
        >
          {([canSubmit, isSubmitting]) => (
            <button type="submit" disabled={!canSubmit || isSubmitting}>
              {isSubmitting ? 'Adding...' : 'Add Todo'}
            </button>
          )}
        </createForm.Subscribe>
      </form>

      {todosQuery.isPending && <p>Loading todos...</p>}
      {todosQuery.error && (
        <p role="alert" style={{ color: '#dc2626' }}>
          {todosQuery.error.message}
        </p>
      )}

      {todosQuery.data && todosQuery.data.length === 0 && (
        <p data-testid="empty-todos">
          No todos yet. Create your first one above.
        </p>
      )}

      {todosQuery.data && todosQuery.data.length > 0 && (
        <ul
          data-testid="todo-list"
          style={{
            listStyle: 'none',
            padding: 0,
            margin: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          {todosQuery.data.map((todo) => (
            <li
              key={todo.id}
              data-testid={`todo-item-${todo.id}`}
              style={{
                padding: '0.75rem 1rem',
                border: '1px solid #e2e8f0',
                borderRadius: '0.5rem',
                backgroundColor: '#ffffff',
              }}
            >
              {editingId === todo.id ? (
                <EditTodoForm
                  todo={todo}
                  onCancel={() => setEditingId(null)}
                  onSave={async (values) => {
                    await updateMutation.mutateAsync({
                      id: todo.id,
                      title: values.title,
                      description: values.description.trim() || null,
                    });
                  }}
                />
              ) : (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                  }}
                >
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.5rem',
                      flex: 1,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={todo.completed}
                      onChange={() =>
                        toggleMutation.mutate({
                          id: todo.id,
                          completed: !todo.completed,
                        })
                      }
                      aria-label={`Mark "${todo.title}" as ${todo.completed ? 'incomplete' : 'complete'}`}
                    />
                    <div>
                      <div
                        style={{
                          fontWeight: 600,
                          textDecoration: todo.completed
                            ? 'line-through'
                            : 'none',
                          color: todo.completed ? '#64748b' : '#0f172a',
                        }}
                      >
                        {todo.title}
                      </div>
                      {todo.description && (
                        <p
                          style={{
                            margin: '0.25rem 0 0',
                            fontSize: '0.875rem',
                            color: '#475569',
                          }}
                        >
                          {todo.description}
                        </p>
                      )}
                    </div>
                  </label>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button type="button" onClick={() => setEditingId(todo.id)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(todo.id)}
                      disabled={deleteMutation.isPending}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EditTodoForm({
  todo,
  onSave,
  onCancel,
}: {
  todo: Todo;
  onSave: (values: { title: string; description: string }) => Promise<void>;
  onCancel: () => void;
}) {
  const editForm = useForm({
    defaultValues: {
      title: todo.title,
      description: todo.description ?? '',
    },
    validators: {
      onSubmit: TodoFormSchema,
    },
    onSubmit: async ({ value }) => {
      await onSave(value);
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void editForm.handleSubmit();
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
    >
      <editForm.Field name="title">
        {(field) => (
          <label
            style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
          >
            <span>Edit Title</span>
            <input
              name={field.name}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(e) => field.handleChange(e.target.value)}
            />
            {field.state.meta.errors.length > 0 && (
              <span
                role="alert"
                style={{ color: '#dc2626', fontSize: '0.875rem' }}
              >
                {field.state.meta.errors.map(formatError).join(', ')}
              </span>
            )}
          </label>
        )}
      </editForm.Field>

      <editForm.Field name="description">
        {(field) => (
          <label
            style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
          >
            <span>Edit Description</span>
            <textarea
              name={field.name}
              rows={2}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(e) => field.handleChange(e.target.value)}
            />
          </label>
        )}
      </editForm.Field>

      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <editForm.Subscribe
          selector={(state) => [state.canSubmit, state.isSubmitting] as const}
        >
          {([canSubmit, isSubmitting]) => (
            <button type="submit" disabled={!canSubmit || isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save'}
            </button>
          )}
        </editForm.Subscribe>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
