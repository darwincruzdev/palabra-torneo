import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Texto } from './src/components/Texto';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import {
  DarkTheme,
  NavigationContainer,
  type LinkingOptions,
  NavigatorScreenParams,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProveedorApp, useApp } from './src/estado/AppContext';
import { useTipografia } from './src/tipografia';
import { codigoDesdeUrl } from './src/game/invitacion';
import { cargarCodigoPendiente, guardarCodigoPendiente } from './src/almacen/local';
import { AnclaRelojes } from './src/components/SpriteMascota';
import { MAQUETA_ACTIVA } from './src/maqueta/datos';
import { BarraPestanas } from './src/components/BarraPestanas';
import { PantallaMascota } from './src/screens/PantallaMascota';
import { PantallaParque } from './src/screens/PantallaParque';
import { PantallaResidencia } from './src/screens/PantallaResidencia';
import { VistaTorneo } from './src/components/VistaTorneo';
import { PantallaAcceso } from './src/screens/PantallaAcceso';
import { PantallaBienvenida } from './src/screens/PantallaBienvenida';
import { PantallaTabla } from './src/screens/PantallaTabla';
import { PantallaJuego } from './src/screens/PantallaJuego';
import { PantallaHistorial } from './src/screens/PantallaHistorial';
import { PantallaPerfil } from './src/screens/PantallaPerfil';
import { AvisoRangos } from './src/components/AvisoRangos';
import { AvisoLogros } from './src/components/AvisoLogros';
import { AvisoVersion } from './src/components/AvisoVersion';
import { PantallaLogros } from './src/screens/PantallaLogros';
import { PantallaArcade } from './src/screens/PantallaArcade';
import { PantallaTorneos } from './src/screens/PantallaTorneos';
import { PantallaAjustesTorneo } from './src/screens/PantallaAjustesTorneo';
import { PantallaNormas } from './src/screens/PantallaNormas';
import { PantallaDuelos } from './src/screens/PantallaDuelos';
import { PantallaDuelo } from './src/screens/PantallaDuelo';
import { ANCHO_COLUMNA, colores, espaciado, fuentes, texto } from './src/tema';

export type RutasJugar = {
  Lista: undefined;
  Partida: undefined;
};

export type RutasPestanas = {
  Jugar: NavigatorScreenParams<RutasJugar> | undefined;
  Tabla: undefined;
  Jornadas: undefined;
  Parque: { torneoId?: string } | undefined;
  /** `abrirRangos` llega del aviso de copas: baja solo hasta las recompensas. */
  Perfil: { abrirRangos?: boolean } | undefined;
};

export type RutasApp = {
  Principal: NavigatorScreenParams<RutasPestanas> | undefined;
  Ajustes: { torneoId: string };
  /** Sin torneo, se elige liga antes de entrar. */
  Logros: { torneoId?: string } | undefined;
  /** Sin torneo, se elige liga antes de entrar, igual que los logros. */
  /** Sin `duenyo`, la mía; con el de otro, la suya, de visita. */
  Mascota: { torneoId?: string; duenyo?: string } | undefined;
  /** La residencia de las jubiladas. Sin torneo, se elige liga antes. */
  Residencia: { torneoId?: string } | undefined;
  Normas: undefined;
  Arcade: undefined;
  Duelos: undefined;
  Duelo: { dueloId: string };
};

/**
 * Las direcciones de cada pantalla.
 *
 * Sin esto, en la web el botón atrás del navegador se salía de la app en vez de
 * retroceder una pantalla, porque la navegación no tocaba el historial. En el
 * móvil el botón atrás de Android ya funcionaba solo.
 *
 * El enlace de invitación no entra aquí: va a `/unirse.html`, que es una página
 * estática aparte y la sirve el hosting, no la app. El código llega por la
 * query (`?t=`), que se lee al arrancar y se guarda, así que sigue valiendo
 * aunque la dirección cambie al navegar.
 */
const ENLACES: LinkingOptions<RutasApp> = {
  prefixes: [Linking.createURL('/')],
  config: {
    screens: {
      Principal: {
        path: '',
        screens: {
          Jugar: { path: '', screens: { Lista: '', Partida: 'partida' } },
          Tabla: 'tabla',
          Jornadas: 'jornadas',
          Parque: 'parque',
          Perfil: 'perfil',
        },
      },
      Ajustes: 'torneo/:torneoId/ajustes',
      Logros: 'logros',
      Mascota: 'mascota',
      Residencia: 'residencia',
      Normas: 'normas',
      Arcade: 'arcade',
      Duelos: 'duelos',
      Duelo: 'duelo/:dueloId',
    },
  },
};

const Pila = createNativeStackNavigator<RutasApp>();
const PilaJugar = createNativeStackNavigator<RutasJugar>();
const Pestanas = createBottomTabNavigator<RutasPestanas>();
const navegacion = createNavigationContainerRef<RutasApp>();

const temaNavegacion = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colores.fondo,
    card: colores.fondo,
    text: colores.texto,
    border: colores.borde,
    primary: colores.acento,
  },
};

type VistaMaqueta = { ver: string | null; hoja: string | null };

function leerVista(url: string | null): VistaMaqueta {
  if (!url) return { ver: null, hoja: null };
  try {
    const params = new URL(url).searchParams;
    return { ver: params.get('ver'), hoja: params.get('hoja') };
  } catch {
    return { ver: null, hoja: null };
  }
}

/**
 * Decide qué enseñar: la entrada con Google, un rato de carga mientras se
 * recupera la sesión, o la app.
 */
function Raiz() {
  const { sesion, hayFirebase, perfilConfigurado, elegirTorneo } = useApp();
  const [codigoEntrante, setCodigoEntrante] = useState<string | null>(null);
  const [sinCuenta, setSinCuenta] = useState(false);
  const [vista, setVista] = useState<VistaMaqueta>({ ver: null, hoja: null });

  useEffect(() => {
    Linking.getInitialURL().then(async (url) => {
      if (MAQUETA_ACTIVA) setVista(leerVista(url));
      const codigo = codigoDesdeUrl(url) ?? (await cargarCodigoPendiente());
      if (codigo) setCodigoEntrante(codigo);
    });
    const suscripcion = Linking.addEventListener('url', ({ url }) => {
      const codigo = codigoDesdeUrl(url);
      if (codigo) {
        setCodigoEntrante(codigo);
        guardarCodigoPendiente(codigo);
      }
    });
    return () => suscripcion.remove();
  }, []);

  const guardarCodigo = useCallback((codigo: string) => {
    setCodigoEntrante(codigo);
    guardarCodigoPendiente(codigo);
  }, []);

  const consumirCodigo = useCallback(() => {
    setCodigoEntrante(null);
    guardarCodigoPendiente(null);
  }, []);

  useEffect(() => {
    if (!codigoEntrante || !sesion.usuario) return;
    if (navegacion.isReady()) {
      navegacion.navigate('Principal', { screen: 'Jugar', params: { screen: 'Lista' } });
    }
  }, [codigoEntrante, sesion.usuario]);

  // La maqueta abre una pantalla concreta para poder fotografiarla.
  useEffect(() => {
    if (!MAQUETA_ACTIVA || !vista.ver || vista.ver === 'acceso') return;
    let vivo = true;
    const ir = () => {
      if (!vivo) return;
      if (!navegacion.isReady()) {
        setTimeout(ir, 40);
        return;
      }
      const ver = vista.ver;
      if (ver === 'jugar' || ver === 'partida' || ver === 'diaria') {
        elegirTorneo(ver === 'diaria' ? 'libre' : 'familia-cruz');
        navegacion.navigate('Principal', { screen: 'Jugar', params: { screen: 'Partida' } });
      } else if (ver === 'tabla') navegacion.navigate('Principal', { screen: 'Tabla' });
      else if (ver === 'jornadas') navegacion.navigate('Principal', { screen: 'Jornadas' });
      else if (ver === 'perfil') navegacion.navigate('Principal', { screen: 'Perfil' });
      else if (ver === 'ajustes') navegacion.navigate('Ajustes', { torneoId: 'familia-cruz' });
      else if (ver === 'parque') navegacion.navigate('Principal', { screen: 'Parque' });
      else if (ver === 'residencia') navegacion.navigate('Residencia', { torneoId: 'familia-cruz' });
      else if (ver === 'mascota') navegacion.navigate('Mascota', { torneoId: 'familia-cruz' });
      else if (ver === 'normas') navegacion.navigate('Normas');
      else if (ver === 'duelos') navegacion.navigate('Duelos');
      else if (ver === 'arcade') navegacion.navigate('Arcade');
    };
    ir();
    return () => {
      vivo = false;
    };
  }, [vista.ver, sesion.usuario, elegirTorneo]);

  if (hayFirebase && sesion.cargando && !sesion.usuario && !sinCuenta) {
    return (
      <View style={{ flex: 1, backgroundColor: colores.fondo, justifyContent: 'center' }}>
        <ActivityIndicator color={colores.correcta} size="large" />
      </View>
    );
  }

  if ((hayFirebase && !sesion.usuario && !sinCuenta) || vista.ver === 'acceso') {
    return <PantallaAcceso onCodigo={guardarCodigo} onSinCuenta={() => setSinCuenta(true)} />;
  }

  if (hayFirebase && perfilConfigurado === false) {
    return <PantallaBienvenida />;
  }

  return (
    <NavigationContainer ref={navegacion} theme={temaNavegacion} linking={ENLACES}>
      <Pila.Navigator
        screenOptions={({ navigation }) => ({
          headerStyle: { backgroundColor: colores.fondo },
          headerTintColor: colores.texto,
          headerTitleAlign: 'center',
          headerTitleStyle: {
            fontFamily: fuentes.titularNegro,
            fontSize: texto.grande,
            letterSpacing: 0.8,
            textTransform: 'uppercase',
          },
          contentStyle: { backgroundColor: colores.fondo },
          headerLeft: ({ canGoBack }) =>
            canGoBack ? (
              <Pressable
                onPress={navigation.goBack}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Volver"
                style={({ pressed }) => [estilos.volver, pressed && { opacity: 0.6 }]}
              >
                <Texto style={estilos.flechaVolver}>←</Texto>
              </Pressable>
            ) : null,
        })}
      >
        <Pila.Screen name="Principal" options={{ headerShown: false }}>
          {() => (
            <Pestanas.Navigator
              tabBar={(props) => <BarraPestanas {...props} />}
              screenOptions={{ headerShown: false }}
            >
              <Pestanas.Screen
                name="Jugar"
                listeners={({ navigation }) => ({
                  tabPress: () => {
                    navigation.navigate('Jugar', { screen: 'Lista' });
                  },
                })}
              >
                {() => (
                  <PilaJugar.Navigator screenOptions={{ headerShown: false }}>
                    <PilaJugar.Screen name="Lista">
                      {({ navigation }) => (
                        <PantallaTorneos
                          jugar={(torneoId) => {
                            elegirTorneo(torneoId);
                            navigation.navigate('Partida');
                          }}
                          jugarDiaria={() => {
                            elegirTorneo('libre');
                            navigation.navigate('Partida');
                          }}
                          irADuelos={() => navigation.navigate('Duelos')}
                          irAArcade={() => navigation.navigate('Arcade')}
                          irAMascota={(torneoId, duenyo) =>
                            navigation
                              .getParent()
                              ?.getParent()
                              ?.navigate('Mascota', { torneoId, duenyo })
                          }
                          codigoEntrante={codigoEntrante}
                          codigoConsumido={consumirCodigo}
                        />
                      )}
                    </PilaJugar.Screen>
                    <PilaJugar.Screen name="Partida">
                      {({ navigation }) => (
                        <PantallaJuego
                          irATorneos={() => navigation.goBack()}
                          irATabla={() => navigation.getParent()?.navigate('Tabla')}
                        />
                      )}
                    </PilaJugar.Screen>
                  </PilaJugar.Navigator>
                )}
              </Pestanas.Screen>

              <Pestanas.Screen name="Tabla">
                {({ navigation }) => (
                  <VistaTorneo forzarId={vista.ver === 'tabla' ? 'familia-cruz' : null} que="la tabla">
                    {(torneoId, volver) => (
                      <PantallaTabla
                        torneoId={torneoId}
                        volver={volver}
                        irAAjustes={(id) => navigation.navigate('Ajustes', { torneoId: id })}
                        irALogros={(id) => navigation.navigate('Logros', { torneoId: id })}
                        irAMascota={(duenyo) =>
                          navigation.navigate('Mascota', { torneoId, duenyo })
                        }
                        invitarInicial={vista.hoja === 'invitar'}
                        arsenalInicial={vista.hoja === 'arsenal'}
                      />
                    )}
                  </VistaTorneo>
                )}
              </Pestanas.Screen>

              <Pestanas.Screen name="Jornadas">
                {() => (
                  <VistaTorneo
                    forzarId={vista.ver === 'jornadas' ? 'familia-cruz' : null}
                    que="las jornadas"
                  >
                    {(torneoId, volver) => (
                      <PantallaHistorial torneoId={torneoId} volver={volver} />
                    )}
                  </VistaTorneo>
                )}
              </Pestanas.Screen>

              <Pestanas.Screen name="Parque">
                {({ navigation, route }) => (
                  <VistaTorneo
                    /*
                      Quien llega desde la ficha de su mascota viene a por esa
                      liga: volver de una pantalla apilada reinicia la pestaña,
                      y sin esto aterrizaría en el selector de ligas.
                    */
                    forzarId={
                      route.params?.torneoId ??
                      (vista.ver === 'parque' ? 'familia-cruz' : null)
                    }
                    seguirAlActivo
                    que="el parque"
                  >
                    {(torneoId, volver, cambiar) => (
                      <PantallaParque
                        torneoId={torneoId}
                        volver={volver}
                        cambiarDeLiga={cambiar}
                        irAMiMascota={() => navigation.navigate('Mascota', { torneoId })}
                        irAMascotaDe={(duenyo) =>
                          navigation.navigate('Mascota', { torneoId, duenyo })
                        }
                        irALaResidencia={() =>
                          navigation.navigate('Residencia', { torneoId })
                        }
                      />
                    )}
                  </VistaTorneo>
                )}
              </Pestanas.Screen>

              <Pestanas.Screen name="Perfil">
                {({ navigation, route }) => (
                  <PantallaPerfil
                    abrirRangos={route.params?.abrirRangos === true}
                    irANormas={() => navigation.navigate('Normas')}
                    irALogros={() => navigation.navigate('Logros')}
                    irATorneo={(torneoId) => {
                      elegirTorneo(torneoId);
                      navigation.navigate('Jugar', { screen: 'Partida' });
                    }}
                  />
                )}
              </Pestanas.Screen>
            </Pestanas.Navigator>
          )}
        </Pila.Screen>

        <Pila.Screen name="Ajustes" options={{ title: 'Ajustes del torneo' }}>
          {({ navigation, route }) => (
            <PantallaAjustesTorneo
              torneoId={route.params.torneoId}
              volver={() => navigation.goBack()}
            />
          )}
        </Pila.Screen>

        <Pila.Screen name="Logros" options={{ headerShown: false }}>
          {({ navigation, route }) => (
            <VistaTorneo
              forzarId={route.params?.torneoId ?? null}
              que="los logros"
              salir={() => navigation.goBack()}
            >
              {(torneoId, volver) => (
                <PantallaLogros
                  torneoId={torneoId}
                  // Con una sola liga no hay selector al que volver: se sale.
                  volver={volver ?? (() => navigation.goBack())}
                />
              )}
            </VistaTorneo>
          )}
        </Pila.Screen>

        <Pila.Screen name="Mascota" options={{ headerShown: false }}>
          {({ navigation, route }) => (
            <VistaTorneo
              forzarId={route.params?.torneoId ?? null}
              que="tu mascota"
              salir={() => navigation.goBack()}
            >
              {(torneoId, volver) => (
                <PantallaMascota
                  torneoId={torneoId}
                  duenyo={route.params?.duenyo}
                  irAMascotaDe={(otro) =>
                    navigation.push('Mascota', { torneoId, duenyo: otro })
                  }
                  irAJugar={() => {
                    elegirTorneo(torneoId);
                    navigation.navigate('Principal', {
                      screen: 'Jugar',
                      params: { screen: 'Partida' },
                    });
                  }}
                  volver={volver ?? (() => navigation.goBack())}
                  irAlParque={() =>
                    navigation.navigate('Principal', {
                      screen: 'Parque',
                      params: { torneoId },
                    })
                  }
                  irALaResidencia={() => navigation.push('Residencia', { torneoId })}
                />
              )}
            </VistaTorneo>
          )}
        </Pila.Screen>

        <Pila.Screen name="Residencia" options={{ headerShown: false }}>
          {({ navigation, route }) => (
            <VistaTorneo
              forzarId={route.params?.torneoId ?? null}
              que="la residencia"
              salir={() => navigation.goBack()}
            >
              {(torneoId, volver) => (
                <PantallaResidencia
                  torneoId={torneoId}
                  volver={volver ?? (() => navigation.goBack())}
                />
              )}
            </VistaTorneo>
          )}
        </Pila.Screen>

        <Pila.Screen name="Normas" component={PantallaNormas} options={{ title: 'Cómo se juega' }} />

        <Pila.Screen name="Arcade" options={{ headerShown: false }}>
          {({ navigation }) => (
            <PantallaArcade
              volver={() => navigation.navigate('Principal', { screen: 'Jugar' })}
            />
          )}
        </Pila.Screen>

        <Pila.Screen name="Duelos" options={{ title: 'Duelo' }}>
          {({ navigation }) => (
            <PantallaDuelos irAlDuelo={(dueloId) => navigation.replace('Duelo', { dueloId })} />
          )}
        </Pila.Screen>

        <Pila.Screen name="Duelo" options={{ headerShown: false }}>
          {({ navigation, route }) => (
            <PantallaDuelo
              dueloId={route.params.dueloId}
              volver={() => navigation.navigate('Principal', { screen: 'Jugar' })}
              irAOtroDuelo={(otro) => navigation.replace('Duelo', { dueloId: otro })}
            />
          )}
        </Pila.Screen>
      </Pila.Navigator>

      {/* Sobre toda la app: el aviso tiene que salir se abra donde se abra. */}
      <AvisoRangos
        irAElegir={() =>
          navegacion.navigate('Principal', {
            screen: 'Perfil',
            params: { abrirRangos: true },
          })
        }
      />
      <AvisoLogros irALogros={(torneoId) => navegacion.navigate('Logros', { torneoId })} />
    </NavigationContainer>
  );
}

function Columna({ children }: { children: React.ReactNode }) {
  return (
    <View style={estilos.fondo}>
      <View style={estilos.columna}>{children}</View>
    </View>
  );
}

export default function App() {
  const tipografiaLista = useTipografia();

  if (!tipografiaLista) {
    return <View style={estilos.fondo} />;
  }

  return (
    <SafeAreaProvider>
      <ProveedorApp>
        <StatusBar style="light" />
        {/*
          Montadas aquí y para siempre: los relojes compartidos se paran solos
          en cuanto nadie los usa, y el de correr o el de dormir se quedan sin
          clientes cada dos por tres.
        */}
        <AnclaRelojes />
        {/* Encima de todo: si hay versión nueva, lo dice y recarga. */}
        <AvisoVersion />
        <Columna>
          <Raiz />
        </Columna>
      </ProveedorApp>
    </SafeAreaProvider>
  );
}

const estilos = StyleSheet.create({
  volver: { paddingRight: espaciado.md, paddingVertical: espaciado.xs },
  flechaVolver: {
    color: colores.texto,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: texto.grande,
    lineHeight: texto.grande + 4,
  },
  perfil: { paddingRight: espaciado.md, paddingLeft: espaciado.sm },
  fondo: { flex: 1, backgroundColor: colores.fondo, alignItems: 'center' },
  columna: { flex: 1, width: '100%', maxWidth: ANCHO_COLUMNA },
});
