import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  SerializeOptions,
} from '@nestjs/common';
import {
  type CreateTodoRequest,
  CreateTodoRequestSchema,
  type DeleteTodoResponse,
  DeleteTodoResponseSchema,
  type TodoListResponse,
  TodoListResponseSchema,
  type TodoResponse,
  TodoResponseSchema,
  type UpdateTodoRequest,
  UpdateTodoRequestSchema,
} from '@repo/contracts/todos';
import { TodosService } from './todos.service.js';

@Controller('todos')
export class TodosController {
  constructor(private readonly todosService: TodosService) {}

  @Get()
  @SerializeOptions({ schema: TodoListResponseSchema })
  async list(): Promise<TodoListResponse> {
    return this.todosService.list();
  }

  @Get(':id')
  @SerializeOptions({ schema: TodoResponseSchema })
  async getById(@Param('id', ParseUUIDPipe) id: string): Promise<TodoResponse> {
    return this.todosService.getById(id);
  }

  @Post()
  @SerializeOptions({ schema: TodoResponseSchema })
  async create(
    @Body({ schema: CreateTodoRequestSchema }) body: CreateTodoRequest,
  ): Promise<TodoResponse> {
    return this.todosService.create(body);
  }

  @Patch(':id')
  @SerializeOptions({ schema: TodoResponseSchema })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: UpdateTodoRequestSchema }) body: UpdateTodoRequest,
  ): Promise<TodoResponse> {
    return this.todosService.update(id, body);
  }

  @Delete(':id')
  @SerializeOptions({ schema: DeleteTodoResponseSchema })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DeleteTodoResponse> {
    return this.todosService.remove(id);
  }
}
