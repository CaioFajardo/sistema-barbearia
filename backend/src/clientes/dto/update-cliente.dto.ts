import { PartialType } from '@nestjs/mapped-types';
import { CreateClienteDto } from './create-cliente.dto.js';

// null não vale como "não alterar": é validado e recusado.
export class UpdateClienteDto extends PartialType(CreateClienteDto, { skipNullProperties: false }) {}
