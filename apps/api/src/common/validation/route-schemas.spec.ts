import {
  Body,
  Controller,
  Module,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { AppModule } from '../../app.module.js';
import { HealthController } from '../../health/health.controller.js';
import { TodosController } from '../../todos/todos.controller.js';
import { collectControllers, findUnvalidatedParams } from './route-schemas.js';

describe('route input schemas', () => {
  it('every @Body, @Query and @Param in the app has a schema or a pipe', async () => {
    const controllers = await collectControllers(AppModule);

    // Guards against the walk silently finding nothing.
    expect(controllers).toEqual(
      expect.arrayContaining([TodosController, HealthController]),
    );
    expect(findUnvalidatedParams(controllers)).toEqual([]);
  });

  it('reports params that would reach the handler unvalidated', async () => {
    const Schema = z.object({ name: z.string() });

    @Controller('fixture')
    class FixtureController {
      @Post(':id')
      unchecked(
        @Param('id') _id: string,
        @Body() _body: unknown,
        @Query('page') _page: string,
      ): void {}

      @Post()
      checked(
        @Body({ schema: Schema }) _body: unknown,
        @Query('page', ParseIntPipe) _page: number,
      ): void {}
    }

    @Module({ controllers: [FixtureController] })
    class FixtureModule {}

    @Module({ imports: [{ module: FixtureModule }] })
    class RootModule {}

    expect(
      findUnvalidatedParams(await collectControllers(RootModule)).sort(),
    ).toEqual(
      [
        "FixtureController.unchecked @Param('id')",
        "FixtureController.unchecked @Query('page')",
        'FixtureController.unchecked @Body()',
      ].sort(),
    );
  });
});
