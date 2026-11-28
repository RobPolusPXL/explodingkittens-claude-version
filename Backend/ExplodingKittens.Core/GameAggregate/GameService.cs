using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.GameAggregate.Contracts;
using ExplodingKittens.Core.PlayerAggregate.Contracts;

namespace ExplodingKittens.Core.GameAggregate;

/// <inheritdoc cref="IGameService"/>
internal class GameService : IGameService
{
    private readonly IGameRepository _gameRepository;

    public GameService(IGameRepository gameRepository)
    {
        _gameRepository = gameRepository;
    }

    public IGame GetGame(Guid gameId)
    {
        return _gameRepository.GetById(gameId);
    }

    public IGame PlayAction(Guid gameId, Guid playerId, IReadOnlyList<Card> cards, Guid? targetPlayerId, Card? targetCard, int? drawPileIndex)
    {
        IGame game = _gameRepository.GetById(gameId);
        EnsurePlayerHoldsCards(game, playerId, cards);
        game.PlayAction(playerId, cards, targetPlayerId, targetCard, drawPileIndex);
        return game;
        //TODO (EXTRA): computer players should automatically decide whether to nope the action or not.
        //TODO (EXTRA): Also, if the action is a 'Favor' action, the computer player receiving the favor should automatically decide which card to give as a favor
    }

    public IGame DrawCard(Guid gameId, Guid playerId)
    {
        IGame game = _gameRepository.GetById(gameId);
        game.DrawCard(playerId);
        return game;
        //TODO (EXTRA): if the player at turn is a computer player, the computer player should decide its action automatically
    }

    public IGame NopePendingAction(Guid gameId, Guid playerId)
    {
        IGame game = _gameRepository.GetById(gameId);
        game.NopePendingAction(playerId);
        return game;
        //TODO (EXTRA): computer players should automatically decide whether to counter the nope or not
    }

    public IGame ConfirmNotNopingPendingAction(Guid gameId, Guid playerId)
    {
        IGame game = _gameRepository.GetById(gameId);
        game.ConfirmNotNopingPendingAction(playerId);
        return game;
    }

    public IGame SelectCardToGiveAsAFavor(Guid gameId, Guid playerId, Card card)
    {
        IGame game = _gameRepository.GetById(gameId);
        EnsurePlayerHoldsCards(game, playerId, [card]);
        game.SelectCardToGiveAsAFavor(playerId, card);
        return game;
    }

    /// <summary>
    /// Prevents a player from playing (or giving) cards that are not in their hand.
    /// </summary>
    private static void EnsurePlayerHoldsCards(IGame game, Guid playerId, IReadOnlyList<Card> cards)
    {
        IPlayer? player = game.Players?.FirstOrDefault(p => p.Id == playerId);
        if (player is null)
        {
            return;
        }
        foreach (Card card in cards.Distinct())
        {
            if (player.Hand.Cards.Count(c => c == card) < cards.Count(c => c == card))
            {
                throw new InvalidOperationException($"You don't have enough '{card}' cards in your hand.");
            }
        }
    }
}
