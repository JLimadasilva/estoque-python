from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
from database.db import (
    get_db, close_db, listar_produtos, buscar_produto_por_id,
    cadastrar_produto, atualizar_produto, deletar_produto,
    movimentar_estoque, obter_historico, obter_resumo_estoque
)

app = Flask(__name__)
CORS(app)

app.teardown_appcontext(close_db)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/produtos', methods=['GET'])
def api_listar_produtos():
    produtos = listar_produtos()
    return jsonify(produtos)

@app.route('/api/produtos/<int:produto_id>', methods=['GET'])
def api_buscar_produto(produto_id):
    produto = buscar_produto_por_id(produto_id)
    if produto:
        return jsonify(produto)
    return jsonify({'erro': 'Produto não encontrado'}), 404

@app.route('/api/produtos', methods=['POST'])
def api_cadastrar_produto():
    dados = request.json
    nome = dados.get('nome', '').strip()
    preco_custo = dados.get('preco_custo')
    preco_venda = dados.get('preco_venda')
    
    if not nome:
        return jsonify({'erro': 'Nome é obrigatório'}), 400
    
    if len(nome) < 3:
        return jsonify({'erro': 'Nome deve ter pelo menos 3 caracteres'}), 400
    
    preco_custo = float(preco_custo) if preco_custo else None
    preco_venda = float(preco_venda) if preco_venda else None
    
    produto_id = cadastrar_produto(nome, preco_custo, preco_venda)
    return jsonify({'id': produto_id, 'mensagem': f'Produto "{nome}" cadastrado!'}), 201

@app.route('/api/produtos/<int:produto_id>', methods=['PUT'])
def api_atualizar_produto(produto_id):
    dados = request.json
    nome = dados.get('nome', '').strip()
    preco_custo = dados.get('preco_custo')
    preco_venda = dados.get('preco_venda')
    
    if not nome:
        return jsonify({'erro': 'Nome é obrigatório'}), 400
    
    linhas_afetadas = atualizar_produto(produto_id, nome, preco_custo, preco_venda)
    
    if linhas_afetadas == 0:
        return jsonify({'erro': 'Produto não encontrado'}), 404
    
    return jsonify({'mensagem': 'Produto atualizado!'})

@app.route('/api/produtos/<int:produto_id>', methods=['DELETE'])
def api_deletar_produto(produto_id):
    linhas_afetadas = deletar_produto(produto_id)
    
    if linhas_afetadas == 0:
        return jsonify({'erro': 'Produto não encontrado'}), 404
    
    return jsonify({'mensagem': 'Produto removido!'})

@app.route('/api/movimentar', methods=['POST'])
def api_movimentar():
    dados = request.json
    produto_id = dados.get('produto_id')
    quantidade = dados.get('quantidade')
    tipo = dados.get('tipo')
    
    if not produto_id:
        return jsonify({'erro': 'ID do produto é obrigatório'}), 400
    
    if not quantidade or quantidade <= 0:
        return jsonify({'erro': 'Quantidade deve ser maior que zero'}), 400
    
    if tipo not in ['entrada', 'saida']:
        return jsonify({'erro': 'Tipo deve ser "entrada" ou "saida"'}), 400
    
    sucesso, mensagem = movimentar_estoque(produto_id, quantidade, tipo)
    
    if sucesso:
        return jsonify({'mensagem': mensagem})
    else:
        return jsonify({'erro': mensagem}), 400

@app.route('/api/historico', methods=['GET'])
def api_historico():
    produto_id = request.args.get('produto_id')
    limite = request.args.get('limite', 100, type=int)
    
    if produto_id:
        produto_id = int(produto_id)
    
    historico = obter_historico(produto_id, limite)
    return jsonify(historico)

@app.route('/api/resumo', methods=['GET'])
def api_resumo():
    resumo = obter_resumo_estoque()
    return jsonify(resumo)

if __name__ == '__main__':
    print("=" * 50)
    print("🚀 Servidor iniciado!")
    print("📍 Acesse: http://localhost:5000")
    print("=" * 50)
    app.run(debug=True, host='localhost', port=5000)