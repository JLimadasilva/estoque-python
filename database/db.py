import mysql.connector
from mysql.connector import Error
from flask import g


DB_CONFIG = {
    'host': 'localhost',
    'user': 'root',
    'password': '',  
    'database': 'estoque_db',
    'port': 3306
}

def get_db():
    if 'db' not in g:
        try:
            g.db = mysql.connector.connect(**DB_CONFIG)
        except Error as e:
            print(f"Erro ao conectar ao MySQL: {e}")
            raise
    return g.db

def close_db(e=None):
    db = g.pop('db', None)
    if db is not None and db.is_connected():
        db.close()

# ========== FUNÇÕES DO SISTEMA ==========

def listar_produtos():
    """Retorna todos os produtos"""
    db = get_db()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("SELECT id, nome, quantidade, preco_venda, preco_custo FROM produtos ORDER BY id")
    produtos = cursor.fetchall()
    cursor.close()
    return produtos

def buscar_produto_por_id(produto_id):
    """Busca um produto específico"""
    db = get_db()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("SELECT * FROM produtos WHERE id = %s", (produto_id,))
    produto = cursor.fetchone()
    cursor.close()
    return produto

def cadastrar_produto(nome, preco_custo, preco_venda):
    """Cadastra novo produto e retorna o ID gerado"""
    db = get_db()
    cursor = db.cursor()
    
    cursor.execute(
        "INSERT INTO produtos (nome, preco_custo, preco_venda) VALUES (%s, %s, %s)",
        (nome, preco_custo, preco_venda)
    )
    db.commit()
    produto_id = cursor.lastrowid
    cursor.close()
    return produto_id

def atualizar_produto(produto_id, nome, preco_custo, preco_venda):
    """Atualiza dados de um produto"""
    db = get_db()
    cursor = db.cursor()
    
    cursor.execute(
        "UPDATE produtos SET nome = %s, preco_custo = %s, preco_venda = %s WHERE id = %s",
        (nome, preco_custo, preco_venda, produto_id)
    )
    db.commit()
    cursor.close()
    return cursor.rowcount

def deletar_produto(produto_id):
    """Remove um produto"""
    db = get_db()
    cursor = db.cursor()
    
    cursor.execute("DELETE FROM produtos WHERE id = %s", (produto_id,))
    db.commit()
    cursor.close()
    return cursor.rowcount

def movimentar_estoque(produto_id, quantidade, tipo):
    """
    Registra entrada ou saída de produtos
    tipo: 'entrada' ou 'saida'
    Retorna: (sucesso, mensagem)
    """
    db = get_db()
    cursor = db.cursor(dictionary=True)
    
    try:
        # 1. Verificar se produto existe
        cursor.execute("SELECT quantidade FROM produtos WHERE id = %s", (produto_id,))
        resultado = cursor.fetchone()
        
        if not resultado:
            return False, "Produto não encontrado"
        
        estoque_atual = resultado['quantidade']
        
        # 2. Validar estoque negativo
        if tipo == 'saida' and quantidade > estoque_atual:
            return False, f"Estoque insuficiente! Disponível: {estoque_atual} unidades"
        
        # 3. Atualizar estoque
        if tipo == 'entrada':
            cursor.execute(
                "UPDATE produtos SET quantidade = quantidade + %s WHERE id = %s",
                (quantidade, produto_id)
            )
        else:
            cursor.execute(
                "UPDATE produtos SET quantidade = quantidade - %s WHERE id = %s",
                (quantidade, produto_id)
            )
        
        # 4. Registrar movimentação
        cursor.execute(
            "INSERT INTO movimentacoes (produto_id, tipo, quantidade) VALUES (%s, %s, %s)",
            (produto_id, tipo, quantidade)
        )
        
        db.commit()
        
        cursor.execute("SELECT quantidade FROM produtos WHERE id = %s", (produto_id,))
        novo_estoque = cursor.fetchone()
        
        return True, f"Movimentação realizada! Novo estoque: {novo_estoque['quantidade']} unidades"
        
    except Error as e:
        db.rollback()
        return False, f"Erro no banco de dados: {str(e)}"
    finally:
        cursor.close()

def obter_historico(produto_id=None, limite=100):
    """Retorna histórico de movimentações"""
    db = get_db()
    cursor = db.cursor(dictionary=True)
    
    if produto_id:
        cursor.execute("""
            SELECT m.id, m.produto_id, m.tipo, m.quantidade, m.data, p.nome as produto_nome
            FROM movimentacoes m
            JOIN produtos p ON m.produto_id = p.id
            WHERE m.produto_id = %s
            ORDER BY m.data DESC
            LIMIT %s
        """, (produto_id, limite))
    else:
        cursor.execute("""
            SELECT m.id, m.produto_id, m.tipo, m.quantidade, m.data, p.nome as produto_nome
            FROM movimentacoes m
            JOIN produtos p ON m.produto_id = p.id
            ORDER BY m.data DESC
            LIMIT %s
        """, (limite,))
    
    historico = cursor.fetchall()
    cursor.close()
    return historico

def obter_resumo_estoque():
    """Retorna estatísticas do estoque"""
    db = get_db()
    cursor = db.cursor(dictionary=True)
    
    cursor.execute("""
        SELECT 
            COUNT(*) as total_produtos,
            SUM(quantidade) as total_itens,
            SUM(quantidade * preco_venda) as valor_total_estoque,
            AVG(preco_venda) as preco_medio
        FROM produtos
    """)
    resumo = cursor.fetchone()
    cursor.close()
    return resumo