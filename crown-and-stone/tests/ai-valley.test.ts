import { it } from 'vitest';
import { match } from './ai-match';

it('ИИ развивается и воюет: valley', () => match('valley'), 240000);
