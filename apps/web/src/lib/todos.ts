import {
  type CreateTodoRequest,
  CreateTodoRequestSchema,
  type DeleteTodoResponse,
  DeleteTodoResponseSchema,
  type Todo,
  TodoListResponseSchema,
  TodoResponseSchema,
  type UpdateTodoRequest,
  UpdateTodoRequestSchema,
} from '@repo/contracts/todos';
import { queryOptions } from '@tanstack/react-query';
import { apiRequest } from './api-client';

export const todoKeys = {
  all: ['todos'] as const,
  list: () => [...todoKeys.all, 'list'] as const,
  detail: (id: string) => [...todoKeys.all, 'detail', id] as const,
};

export async function listTodos(): Promise<Todo[]> {
  const data = await apiRequest({
    path: 'todos',
    method: 'GET',
    responseSchema: TodoListResponseSchema,
  });
  return data.todos;
}

export async function createTodo(input: CreateTodoRequest): Promise<Todo> {
  const data = await apiRequest({
    path: 'todos',
    method: 'POST',
    bodySchema: CreateTodoRequestSchema,
    body: input,
    responseSchema: TodoResponseSchema,
  });
  return data.todo;
}

export async function updateTodo(
  id: string,
  input: UpdateTodoRequest,
): Promise<Todo> {
  const data = await apiRequest({
    path: `todos/${id}`,
    method: 'PATCH',
    bodySchema: UpdateTodoRequestSchema,
    body: input,
    responseSchema: TodoResponseSchema,
  });
  return data.todo;
}

export async function deleteTodo(id: string): Promise<DeleteTodoResponse> {
  return apiRequest({
    path: `todos/${id}`,
    method: 'DELETE',
    responseSchema: DeleteTodoResponseSchema,
  });
}

export function todosQueryOptions() {
  return queryOptions({
    queryKey: todoKeys.list(),
    queryFn: listTodos,
  });
}
