import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import estilos from './LimiteError.module.css';

interface PropiedadesLimiteError {
  children: ReactNode;
  fallback?: ReactNode;
  mensajePersonalizado?: string;
}

interface EstadoLimiteError {
  tieneError: boolean;
  error: Error | null;
}

export class LimiteError extends Component<PropiedadesLimiteError, EstadoLimiteError> {
  public state: EstadoLimiteError = {
    tieneError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): EstadoLimiteError {
    return { tieneError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Error capturado por LimiteError:', error, errorInfo);
  }

  public reiniciar = (): void => {
    this.setState({ tieneError: false, error: null });
  };

  public render(): ReactNode {
    if (this.state.tieneError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className={estilos.contenedorError} role="alert">
          <AlertTriangle size={40} className={estilos.iconoError} />
          <h2 className={estilos.tituloError}>Ocurrió un error inesperado al cargar la vista</h2>
          <p className={estilos.mensajeError}>
            {this.props.mensajePersonalizado ||
              this.state.error?.message ||
              'Hubo un problema al procesar los datos de esta pantalla.'}
          </p>
          <button
            type="button"
            className={estilos.botonReintentar}
            onClick={this.reiniciar}
          >
            <RefreshCw size={15} />
            <span>Reintentar</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
