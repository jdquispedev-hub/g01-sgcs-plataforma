import { NextResponse } from 'next/server';
import { AUTH_COOKIE_NAME, getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

function clearAuthCookie(response: NextResponse) {
  response.cookies.set(AUTH_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
    expires: new Date(0),
  });
}

export async function POST(request: Request) {
  try {
    const session = await getSession();

    if (session) {
      // Registrar salida en auditoría (RNF-10) sin bloquear el cierre de sesión si falla
      try {
        await prisma.auditoriaLog.create({
          data: {
            usuario_id: session.userId,
            accion: 'CIERRE_SESION',
            entidad: 'USUARIO',
            entidad_id: session.userId,
            ip_address: (request.headers.get('x-forwarded-for') || '127.0.0.1').slice(0, 45),
            user_agent: (request.headers.get('user-agent') || 'desconocido').slice(0, 255),
          },
        });
      } catch (auditError) {
        console.warn('No se pudo registrar auditoría de cierre de sesión:', auditError);
      }
    }

    const response = NextResponse.json({
      success: true,
      message: 'Sesión cerrada correctamente',
    });

    clearAuthCookie(response);
    return response;
  } catch (error) {
    console.error('Error en /api/auth/logout:', error);
    const response = NextResponse.json(
      { success: true, message: 'Sesión cerrada' },
      { status: 200 }
    );
    clearAuthCookie(response);
    return response;
  }
}
