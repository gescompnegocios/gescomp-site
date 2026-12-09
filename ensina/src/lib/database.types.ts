export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      alunos: {
        Row: {
          aceite_privacidade_em: string | null
          aceite_regras_em: string | null
          ativo: boolean
          atualizado_em: string
          cidade: string | null
          cpf: string | null
          crc: string | null
          criado_em: string
          data_nascimento: string | null
          email: string
          expectativa: string | null
          id: string
          instituicao: string | null
          lead_id: string | null
          nome: string
          situacao: string | null
          uf: string | null
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          aceite_privacidade_em?: string | null
          aceite_regras_em?: string | null
          ativo?: boolean
          atualizado_em?: string
          cidade?: string | null
          cpf?: string | null
          crc?: string | null
          criado_em?: string
          data_nascimento?: string | null
          email: string
          expectativa?: string | null
          id: string
          instituicao?: string | null
          lead_id?: string | null
          nome: string
          situacao?: string | null
          uf?: string | null
          whatsapp: string
        }
        Update: {
          aceite_privacidade_em?: string | null
          aceite_regras_em?: string | null
          ativo?: boolean
          atualizado_em?: string
          cidade?: string | null
          cpf?: string | null
          crc?: string | null
          criado_em?: string
          data_nascimento?: string | null
          email?: string
          expectativa?: string | null
          id?: string
          instituicao?: string | null
          lead_id?: string | null
          nome?: string
          situacao?: string | null
          uf?: string | null
          whatsapp?: string
        }
        Relationships: [
          {
            foreignKeyName: "alunos_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alunos_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      alunos_notas: {
        Row: {
          aluno_id: string
          atualizado_em: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          atualizado_em?: string
          texto?: string
        }
        Update: {
          aluno_id?: string
          atualizado_em?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "alunos_notas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: true
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
        ]
      }
      bloqueios: {
        Row: {
          criado_em: string
          fim: string
          id: string
          inicio: string
          motivo: string | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          fim: string
          id?: string
          inicio: string
          motivo?: string | null
        }
        Update: {
          criado_em?: string
          fim?: string
          id?: string
          inicio?: string
          motivo?: string | null
        }
        Relationships: []
      }
      cadastro_tentativas: {
        Row: {
          convite_id: string
          email: string
          tentativa: string
        }
        ComputedFields: never
        Insert: {
          convite_id: string
          email: string
          tentativa?: string
        }
        Update: {
          convite_id?: string
          email?: string
          tentativa?: string
        }
        Relationships: [
          {
            foreignKeyName: "cadastro_tentativas_convite_id_fkey"
            columns: ["convite_id"]
            isOneToOne: true
            referencedRelation: "convites"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracoes: {
        Row: {
          antecedencia_horas: number
          atualizado_em: string
          aviso_novo_cadastro: boolean
          aviso_novo_lead: boolean
          convite_validade_dias: number
          duracao_minutos: number
          email_avisos: string
          empresa_cnpj: string | null
          empresa_nome: string
          empresa_razao_social: string | null
          id: number
          intervalo_minutos: number
          janela_dias: number
          prazo_agendamento_dias: number
          video_apresentacao_url: string | null
          video_convencimento_url: string | null
          whatsapp_escritorio: string
          whatsapp_mentorias: string | null
          zoom_link_padrao: string | null
        }
        ComputedFields: never
        Insert: {
          antecedencia_horas?: number
          atualizado_em?: string
          aviso_novo_cadastro?: boolean
          aviso_novo_lead?: boolean
          convite_validade_dias?: number
          duracao_minutos?: number
          email_avisos?: string
          empresa_cnpj?: string | null
          empresa_nome?: string
          empresa_razao_social?: string | null
          id?: number
          intervalo_minutos?: number
          janela_dias?: number
          prazo_agendamento_dias?: number
          video_apresentacao_url?: string | null
          video_convencimento_url?: string | null
          whatsapp_escritorio?: string
          whatsapp_mentorias?: string | null
          zoom_link_padrao?: string | null
        }
        Update: {
          antecedencia_horas?: number
          atualizado_em?: string
          aviso_novo_cadastro?: boolean
          aviso_novo_lead?: boolean
          convite_validade_dias?: number
          duracao_minutos?: number
          email_avisos?: string
          empresa_cnpj?: string | null
          empresa_nome?: string
          empresa_razao_social?: string | null
          id?: number
          intervalo_minutos?: number
          janela_dias?: number
          prazo_agendamento_dias?: number
          video_apresentacao_url?: string | null
          video_convencimento_url?: string | null
          whatsapp_escritorio?: string
          whatsapp_mentorias?: string | null
          zoom_link_padrao?: string | null
        }
        Relationships: []
      }
      contratacoes: {
        Row: {
          aluno_id: string
          concluida_em: string | null
          convite_id: string | null
          criado_em: string
          encontros_total: number
          forma_pagamento: string
          id: string
          observacao: string | null
          pago_em: string | null
          prazo_agendamento: string | null
          status: string
          tema_outro: string | null
          tema_slug: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          concluida_em?: string | null
          convite_id?: string | null
          criado_em?: string
          encontros_total: number
          forma_pagamento?: string
          id?: string
          observacao?: string | null
          pago_em?: string | null
          prazo_agendamento?: string | null
          status?: string
          tema_outro?: string | null
          tema_slug?: string | null
          valor?: number
        }
        Update: {
          aluno_id?: string
          concluida_em?: string | null
          convite_id?: string | null
          criado_em?: string
          encontros_total?: number
          forma_pagamento?: string
          id?: string
          observacao?: string | null
          pago_em?: string | null
          prazo_agendamento?: string | null
          status?: string
          tema_outro?: string | null
          tema_slug?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "contratacoes_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratacoes_convite_id_fkey"
            columns: ["convite_id"]
            isOneToOne: false
            referencedRelation: "convites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratacoes_tema_slug_fkey"
            columns: ["tema_slug"]
            isOneToOne: false
            referencedRelation: "temas"
            referencedColumns: ["slug"]
          },
        ]
      }
      convites: {
        Row: {
          aluno_id: string | null
          criado_em: string
          criado_por: string | null
          encontros_total: number
          expira_em: string
          forma_pagamento: string
          id: string
          lead_id: string
          observacao: string | null
          pago_em: string
          status: string
          tema_outro: string | null
          tema_slug: string | null
          token_hash: string
          usado_em: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          aluno_id?: string | null
          criado_em?: string
          criado_por?: string | null
          encontros_total: number
          expira_em: string
          forma_pagamento?: string
          id?: string
          lead_id: string
          observacao?: string | null
          pago_em?: string
          status?: string
          tema_outro?: string | null
          tema_slug?: string | null
          token_hash: string
          usado_em?: string | null
          valor?: number
        }
        Update: {
          aluno_id?: string | null
          criado_em?: string
          criado_por?: string | null
          encontros_total?: number
          expira_em?: string
          forma_pagamento?: string
          id?: string
          lead_id?: string
          observacao?: string | null
          pago_em?: string
          status?: string
          tema_outro?: string | null
          tema_slug?: string | null
          token_hash?: string
          usado_em?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "convites_aluno_fk"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "convites_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "convites_tema_slug_fkey"
            columns: ["tema_slug"]
            isOneToOne: false
            referencedRelation: "temas"
            referencedColumns: ["slug"]
          },
        ]
      }
      disponibilidade: {
        Row: {
          dia_semana: number
          hora_fim: string
          hora_inicio: string
          id: string
        }
        ComputedFields: never
        Insert: {
          dia_semana: number
          hora_fim: string
          hora_inicio: string
          id?: string
        }
        Update: {
          dia_semana?: number
          hora_fim?: string
          hora_inicio?: string
          id?: string
        }
        Relationships: []
      }
      emails_log: {
        Row: {
          assunto: string | null
          criado_em: string
          erro: string | null
          id: string
          para: string
          ref_id: string | null
          ref_tabela: string | null
          resend_id: string | null
          status: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          assunto?: string | null
          criado_em?: string
          erro?: string | null
          id?: string
          para: string
          ref_id?: string | null
          ref_tabela?: string | null
          resend_id?: string | null
          status?: string
          tipo: string
        }
        Update: {
          assunto?: string | null
          criado_em?: string
          erro?: string | null
          id?: string
          para?: string
          ref_id?: string | null
          ref_tabela?: string | null
          resend_id?: string | null
          status?: string
          tipo?: string
        }
        Relationships: []
      }
      encontros: {
        Row: {
          aluno_id: string
          atualizado_em: string
          contratacao_id: string
          criado_em: string
          criado_por: string
          fim: string
          historico: NonNullable<Json>
          id: string
          inicio: string
          lembrete_enviado_em: string | null
          link_reuniao: string | null
          numero: number
          periodo: unknown
          remarcacoes: number
          status: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          atualizado_em?: string
          contratacao_id: string
          criado_em?: string
          criado_por?: string
          fim: string
          historico?: NonNullable<Json>
          id?: string
          inicio: string
          lembrete_enviado_em?: string | null
          link_reuniao?: string | null
          numero?: number
          periodo?: never
          remarcacoes?: number
          status?: string
        }
        Update: {
          aluno_id?: string
          atualizado_em?: string
          contratacao_id?: string
          criado_em?: string
          criado_por?: string
          fim?: string
          historico?: NonNullable<Json>
          id?: string
          inicio?: string
          lembrete_enviado_em?: string | null
          link_reuniao?: string | null
          numero?: number
          periodo?: never
          remarcacoes?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "encontros_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "encontros_contratacao_id_fkey"
            columns: ["contratacao_id"]
            isOneToOne: false
            referencedRelation: "contratacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      formatos: {
        Row: {
          ativo: boolean
          destaque: boolean
          encontros: number
          nome: string
          ordem: number
          valor: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          destaque?: boolean
          encontros: number
          nome: string
          ordem?: number
          valor: number
        }
        Update: {
          ativo?: boolean
          destaque?: boolean
          encontros?: number
          nome?: string
          ordem?: number
          valor?: number
        }
        Relationships: []
      }
      leads: {
        Row: {
          aceite_privacidade_em: string | null
          atualizado_em: string
          cidade: string | null
          codigo: string
          crc_situacao: string | null
          criado_em: string
          dificuldade: string | null
          email: string | null
          id: string
          investimento: string | null
          ip_hash: string | null
          nome: string
          observacoes: string | null
          perfil: string | null
          pontuacao: number
          qualificado: boolean
          quando: string | null
          status: string
          tema_outro: string | null
          tema_slug: string | null
          uf: string | null
          utm: NonNullable<Json>
          visto_em: string | null
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          aceite_privacidade_em?: string | null
          atualizado_em?: string
          cidade?: string | null
          codigo?: string
          crc_situacao?: string | null
          criado_em?: string
          dificuldade?: string | null
          email?: string | null
          id?: string
          investimento?: string | null
          ip_hash?: string | null
          nome: string
          observacoes?: string | null
          perfil?: string | null
          pontuacao?: number
          qualificado?: boolean
          quando?: string | null
          status?: string
          tema_outro?: string | null
          tema_slug?: string | null
          uf?: string | null
          utm?: NonNullable<Json>
          visto_em?: string | null
          whatsapp: string
        }
        Update: {
          aceite_privacidade_em?: string | null
          atualizado_em?: string
          cidade?: string | null
          codigo?: string
          crc_situacao?: string | null
          criado_em?: string
          dificuldade?: string | null
          email?: string | null
          id?: string
          investimento?: string | null
          ip_hash?: string | null
          nome?: string
          observacoes?: string | null
          perfil?: string | null
          pontuacao?: number
          qualificado?: boolean
          quando?: string | null
          status?: string
          tema_outro?: string | null
          tema_slug?: string | null
          uf?: string | null
          utm?: NonNullable<Json>
          visto_em?: string | null
          whatsapp?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_tema_slug_fkey"
            columns: ["tema_slug"]
            isOneToOne: false
            referencedRelation: "temas"
            referencedColumns: ["slug"]
          },
        ]
      }
      materiais: {
        Row: {
          arquivo_path: string
          contratacao_id: string
          criado_em: string
          encontro_id: string | null
          id: string
          mime: string | null
          nome_arquivo: string
          tamanho_bytes: number | null
          titulo: string
        }
        ComputedFields: never
        Insert: {
          arquivo_path: string
          contratacao_id: string
          criado_em?: string
          encontro_id?: string | null
          id?: string
          mime?: string | null
          nome_arquivo: string
          tamanho_bytes?: number | null
          titulo: string
        }
        Update: {
          arquivo_path?: string
          contratacao_id?: string
          criado_em?: string
          encontro_id?: string | null
          id?: string
          mime?: string | null
          nome_arquivo?: string
          tamanho_bytes?: number | null
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "materiais_contratacao_id_fkey"
            columns: ["contratacao_id"]
            isOneToOne: false
            referencedRelation: "contratacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materiais_encontro_id_fkey"
            columns: ["encontro_id"]
            isOneToOne: false
            referencedRelation: "encontros"
            referencedColumns: ["id"]
          },
        ]
      }
      perfis: {
        Row: {
          criado_em: string
          email: string
          id: string
          nome: string
          papel: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          email?: string
          id: string
          nome?: string
          papel?: string
        }
        Update: {
          criado_em?: string
          email?: string
          id?: string
          nome?: string
          papel?: string
        }
        Relationships: []
      }
      temas: {
        Row: {
          ativo: boolean
          conteudos: string[]
          na_pratica: string | null
          numero: number | null
          observacao: string | null
          ordem: number
          resumo: string
          slug: string
          tipo: string
          titulo: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          conteudos?: string[]
          na_pratica?: string | null
          numero?: number | null
          observacao?: string | null
          ordem?: number
          resumo?: string
          slug: string
          tipo: string
          titulo: string
          video_url?: string | null
        }
        Update: {
          ativo?: boolean
          conteudos?: string[]
          na_pratica?: string | null
          numero?: number | null
          observacao?: string | null
          ordem?: number
          resumo?: string
          slug?: string
          tipo?: string
          titulo?: string
          video_url?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      agendar_encontro: {
        Args: { p_contratacao: string; p_inicio: string }
        Returns: string
      }
      agendar_encontro_admin: {
        Args: { p_contratacao: string; p_inicio: string }
        Returns: string
      }
      agendar_encontro_aluno_interno: {
        Args: { p_contratacao: string; p_inicio: string }
        Returns: string
      }
      aluno_ativo: { Args: Record<PropertyKey, never>; Returns: boolean }
      concluir_cadastro: {
        Args: { p_dados: Json; p_hash: string; p_usuario: string }
        Returns: Json
      }
      config_publica: { Args: Record<PropertyKey, never>; Returns: Json }
      gerar_codigo_lead: { Args: Record<PropertyKey, never>; Returns: string }
      horarios_livres: {
        Args: Record<PropertyKey, never>
        Returns: {
          fim: string
          inicio: string
        }[]
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      localizar_cadastro: { Args: { p_tentativa: string }; Returns: string }
      recalcular_contratacao: {
        Args: { p_contratacao: string }
        Returns: undefined
      }
      remarcar_encontro_admin: {
        Args: { p_encontro: string; p_fim?: string; p_inicio: string }
        Returns: string
      }
      reservar_cadastro: {
        Args: { p_email: string; p_hash: string }
        Returns: string
      }
      resumo_painel: { Args: Record<PropertyKey, never>; Returns: Json }
      validar_horario_admin: {
        Args: { p_excluir?: string; p_fim: string; p_inicio: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
