import { Test, TestingModule } from '@nestjs/testing';
import { CompatibleService } from './compatible.service';

describe('CompatibleService', () => {
  let service: CompatibleService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [CompatibleService],
    }).compile();

    service = module.get<CompatibleService>(CompatibleService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
