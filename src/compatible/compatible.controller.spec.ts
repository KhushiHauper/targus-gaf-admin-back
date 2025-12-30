import { Test, TestingModule } from '@nestjs/testing';
import { CompatibleController } from './compatible.controller';
import { CompatibleService } from './compatible.service';

describe('CompatibleController', () => {
  let controller: CompatibleController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CompatibleController],
      providers: [CompatibleService],
    }).compile();

    controller = module.get<CompatibleController>(CompatibleController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
