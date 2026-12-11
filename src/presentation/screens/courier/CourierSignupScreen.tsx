import { chooseMode, reloadUser } from '@/application/session/sessionSlice';
import { useAppDispatch } from '@/application/store';
import { Screen } from '@/presentation/components';

import { CourierForm } from './CourierForm';

/**
 * G1 aberto pelo perfil do cliente ("Quero entregar"). O cadastro dá o papel COURIER: a conta é
 * lida de novo e o app vai para o modo entregador, que segue com os documentos (G2).
 */
export function CourierSignupScreen() {
  const dispatch = useAppDispatch();
  return (
    <Screen>
      <CourierForm
        submitLabel="Continuar"
        onSaved={async () => {
          await dispatch(reloadUser());
          await dispatch(chooseMode('entregador'));
        }}
      />
    </Screen>
  );
}
